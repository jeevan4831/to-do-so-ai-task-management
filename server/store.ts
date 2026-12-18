import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Request } from 'express';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in_progress' | 'completed';
export type NotificationType = 'deadline' | 'overdue' | 'daily_reminder' | 'system';

export interface StoredUser {
  id: string;
  email: string;
  full_name: string | null;
  password_hash: string;
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  browser_notifications_enabled: boolean;
  deadline_alerts_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoredSession {
  token: string;
  user_id: string;
  created_at: string;
}

export interface StoredCategory {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string | null;
  created_at: string;
}

export interface StoredSubtask {
  id: string;
  task_id: string;
  user_id: string;
  title: string;
  is_completed: boolean;
  position: number;
  created_at: string;
}

export interface StoredTask {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  notes: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  tags: string[];
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoredNotification {
  id: string;
  user_id: string;
  task_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface StoredNotificationSettings {
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  browser_notifications_enabled: boolean;
  deadline_alerts_enabled: boolean;
}

export interface StoredActivityLog {
  id: string;
  user_id: string;
  task_id: string | null;
  action: string;
  details: string | null;
  created_at: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  categories: StoredCategory[];
  tasks: StoredTask[];
  subtasks: StoredSubtask[];
  notifications: StoredNotification[];
  notification_settings: StoredNotificationSettings;
  activity_logs: StoredActivityLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_PATH = path.join(DATA_DIR, 'smarttask.db.json');
export const LOCAL_USER_ID = 'local-workspace-user';

const DEFAULT_SETTINGS: StoredNotificationSettings = {
  daily_reminder_enabled: true,
  daily_reminder_time: '09:00',
  browser_notifications_enabled: false,
  deadline_alerts_enabled: true,
};

const DEFAULT_DB: DatabaseSchema = {
  users: [],
  sessions: [],
  categories: [],
  tasks: [],
  subtasks: [],
  notifications: [],
  notification_settings: { ...DEFAULT_SETTINGS },
  activity_logs: [],
};

function ensureDbFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
  }
}

export function readDb(): DatabaseSchema {
  ensureDbFile();
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  try {
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      notification_settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.notification_settings ?? {}),
      },
      activity_logs: Array.isArray(parsed.activity_logs) ? parsed.activity_logs : [],
    };
  } catch {
    return { ...DEFAULT_DB, notification_settings: { ...DEFAULT_SETTINGS } };
  }
}

export function writeDb(data: DatabaseSchema): void {
  ensureDbFile();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function getRequestUserId(req: Request, db?: DatabaseSchema): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const store = db ?? readDb();
      const session = store.sessions.find((s) => s.token === token);
      if (session) return session.user_id;
    }
  }
  return LOCAL_USER_ID;
}

export function appendActivity(
  db: DatabaseSchema,
  userId: string,
  taskId: string | null,
  action: string,
  details: string
): void {
  db.activity_logs.unshift({
    id: generateId(),
    user_id: userId,
    task_id: taskId,
    action,
    details,
    created_at: new Date().toISOString(),
  });
  if (db.activity_logs.length > 500) {
    db.activity_logs = db.activity_logs.slice(0, 500);
  }
}
