import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { generateId, readDb, writeDb, type StoredUser } from '../store.ts';

export const authRouter = Router();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function toPublicProfile(user: StoredUser) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    avatar_url: null,
    daily_reminder_enabled: user.daily_reminder_enabled,
    daily_reminder_time: user.daily_reminder_time,
    browser_notifications_enabled: user.browser_notifications_enabled,
    deadline_alerts_enabled: user.deadline_alerts_enabled,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

function getTokenFromHeader(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

authRouter.post('/register', (req, res) => {
  const { email, password, full_name } = req.body as {
    email?: string;
    password?: string;
    full_name?: string;
  };

  const normalizedEmail = email?.trim().toLowerCase() ?? '';
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const db = readDb();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const user: StoredUser = {
    id: generateId(),
    email: normalizedEmail,
    full_name: full_name?.trim() || null,
    password_hash: hashPassword(password),
    daily_reminder_enabled: true,
    daily_reminder_time: '09:00',
    browser_notifications_enabled: false,
    deadline_alerts_enabled: true,
    created_at: now,
    updated_at: now,
  };

  const token = crypto.randomBytes(32).toString('hex');
  db.users.push(user);
  db.sessions.push({ token, user_id: user.id, created_at: now });
  writeDb(db);

  res.status(201).json({
    token,
    user: { id: user.id, email: user.email },
    profile: toPublicProfile(user),
  });
});

authRouter.post('/login', (req, res) => {
  const { email, password } = req.body as {
    email?: string;
    password?: string;
  };

  const normalizedEmail = email?.trim().toLowerCase() ?? '';
  if (!normalizedEmail || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = readDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  db.sessions.push({
    token,
    user_id: user.id,
    created_at: new Date().toISOString(),
  });
  writeDb(db);

  res.json({
    token,
    user: { id: user.id, email: user.email },
    profile: toPublicProfile(user),
  });
});

authRouter.get('/session', (req, res) => {
  const token = getTokenFromHeader(req);
  if (!token) {
    res.status(401).json({ error: 'No active session token.' });
    return;
  }

  const db = readDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }

  const user = db.users.find((u) => u.id === session.user_id);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }

  res.json({
    user: { id: user.id, email: user.email },
    profile: toPublicProfile(user),
  });
});

authRouter.post('/logout', (req, res) => {
  const token = getTokenFromHeader(req);
  if (token) {
    const db = readDb();
    db.sessions = db.sessions.filter((s) => s.token !== token);
    writeDb(db);
  }
  res.status(204).send();
});

authRouter.patch('/profile', (req, res) => {
  const token = getTokenFromHeader(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const db = readDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) {
    res.status(401).json({ error: 'Invalid session.' });
    return;
  }

  const idx = db.users.findIndex((u) => u.id === session.user_id);
  if (idx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const { full_name } = req.body as { full_name?: string | null };
  db.users[idx] = {
    ...db.users[idx],
    full_name: full_name?.trim() || null,
    updated_at: new Date().toISOString(),
  };
  writeDb(db);
  res.json({ profile: toPublicProfile(db.users[idx]) });
});

authRouter.post('/recover', (req, res) => {
  const { email } = req.body as { email?: string };
  const normalizedEmail = email?.trim().toLowerCase() ?? '';
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }

  const db = readDb();
  const exists = db.users.some((u) => u.email === normalizedEmail);
  res.json({
    ok: true,
    accountExists: exists,
    message:
      'If an account exists for that email, you can set a new password right now in local workspace mode (or via Supabase email link when configured).',
  });
});

authRouter.post('/reset-password', (req, res) => {
  const token = getTokenFromHeader(req);
  const { email, newPassword } = req.body as {
    email?: string;
    newPassword?: string;
  };

  if (!newPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }

  const db = readDb();
  let userIdx = -1;

  if (token) {
    const session = db.sessions.find((s) => s.token === token);
    if (session) {
      userIdx = db.users.findIndex((u) => u.id === session.user_id);
    }
  } else if (email) {
    const normalizedEmail = email.trim().toLowerCase();
    userIdx = db.users.findIndex((u) => u.email === normalizedEmail);
  }

  if (userIdx === -1) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  db.users[userIdx] = {
    ...db.users[userIdx],
    password_hash: hashPassword(newPassword),
    updated_at: new Date().toISOString(),
  };
  writeDb(db);
  res.json({ ok: true });
});
