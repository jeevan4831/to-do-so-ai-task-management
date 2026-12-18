import { Router } from 'express';
import {
  generateId,
  getRequestUserId,
  readDb,
  writeDb,
  type DatabaseSchema,
  type StoredNotification,
  type StoredNotificationSettings,
} from '../store.ts';

export const notificationsRouter = Router();

function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalTomorrowISO(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getUserSettings(
  db: DatabaseSchema,
  userId: string
): StoredNotificationSettings {
  const user = db.users.find((u) => u.id === userId);
  if (user) {
    return {
      daily_reminder_enabled: user.daily_reminder_enabled,
      daily_reminder_time: user.daily_reminder_time,
      browser_notifications_enabled: user.browser_notifications_enabled,
      deadline_alerts_enabled: user.deadline_alerts_enabled,
    };
  }
  return db.notification_settings;
}

notificationsRouter.get('/', (req, res) => {
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const sorted = db.notifications
    .filter((n) => n.user_id === userId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json({
    notifications: sorted,
    settings: getUserSettings(db, userId),
  });
});

notificationsRouter.post('/sync', (req, res) => {
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const settings = getUserSettings(db, userId);
  const todayISO = getLocalTodayISO();
  const tomorrowISO = getLocalTomorrowISO();
  const createdList: StoredNotification[] = [];

  const userTasks = db.tasks.filter((t) => t.user_id === userId);
  const userNotifs = db.notifications.filter((n) => n.user_id === userId);

  if (settings.deadline_alerts_enabled) {
    for (const task of userTasks) {
      if (task.status === 'completed' || !task.due_date) continue;

      if (task.due_date < todayISO) {
        const existsToday = userNotifs.some(
          (n) =>
            n.task_id === task.id &&
            n.type === 'overdue' &&
            n.created_at.slice(0, 10) === todayISO
        );
        if (!existsToday) {
          const item: StoredNotification = {
            id: generateId(),
            user_id: userId,
            task_id: task.id,
            type: 'overdue',
            title: `Overdue: ${task.title}`,
            message: `Deadline was ${task.due_date}. Review priority or reschedule.`,
            is_read: false,
            created_at: new Date().toISOString(),
          };
          db.notifications.unshift(item);
          createdList.push(item);
        }
      } else if (task.due_date === todayISO || task.due_date === tomorrowISO) {
        const exists = userNotifs.some(
          (n) =>
            n.task_id === task.id &&
            n.type === 'deadline' &&
            n.created_at.slice(0, 10) === todayISO
        );
        if (!exists) {
          const whenLabel = task.due_date === todayISO ? 'today' : 'tomorrow';
          const item: StoredNotification = {
            id: generateId(),
            user_id: userId,
            task_id: task.id,
            type: 'deadline',
            title: `Upcoming deadline (${whenLabel})`,
            message: `"${task.title}" is due ${whenLabel} (${task.due_date}).`,
            is_read: false,
            created_at: new Date().toISOString(),
          };
          db.notifications.unshift(item);
          createdList.push(item);
        }
      }
    }
  }

  if (settings.daily_reminder_enabled) {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const targetTime = settings.daily_reminder_time || '09:00';
    const activeCount = userTasks.filter((t) => t.status !== 'completed').length;

    if (hhmm >= targetTime && activeCount > 0) {
      const existsDaily = userNotifs.some(
        (n) =>
          n.type === 'daily_reminder' && n.created_at.slice(0, 10) === todayISO
      );
      if (!existsDaily) {
        const dueTodayCount = userTasks.filter(
          (t) => t.status !== 'completed' && t.due_date === todayISO
        ).length;
        const item: StoredNotification = {
          id: generateId(),
          user_id: userId,
          task_id: null,
          type: 'daily_reminder',
          title: 'Daily Productivity Briefing',
          message: `You have ${activeCount} open task(s) (${dueTodayCount} due today).`,
          is_read: false,
          created_at: new Date().toISOString(),
        };
        db.notifications.unshift(item);
        createdList.push(item);
      }
    }
  }

  if (createdList.length > 0) {
    writeDb(db);
  }

  res.json({
    notifications: db.notifications
      .filter((n) => n.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    newlyCreated: createdList,
  });
});

notificationsRouter.patch('/:id/read', (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const idx = db.notifications.findIndex(
    (n) => n.id === id && n.user_id === userId
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }

  db.notifications[idx] = { ...db.notifications[idx], is_read: true };
  writeDb(db);
  res.json(db.notifications[idx]);
});

notificationsRouter.post('/read-all', (req, res) => {
  const db = readDb();
  const userId = getRequestUserId(req, db);
  db.notifications = db.notifications.map((n) =>
    n.user_id === userId ? { ...n, is_read: true } : n
  );
  writeDb(db);
  res.json(db.notifications.filter((n) => n.user_id === userId));
});

notificationsRouter.patch('/settings', (req, res) => {
  const body = req.body as Partial<StoredNotificationSettings>;
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const current = getUserSettings(db, userId);

  const nextSettings: StoredNotificationSettings = {
    daily_reminder_enabled:
      typeof body.daily_reminder_enabled === 'boolean'
        ? body.daily_reminder_enabled
        : current.daily_reminder_enabled,
    daily_reminder_time:
      typeof body.daily_reminder_time === 'string' &&
      /^\d{2}:\d{2}$/.test(body.daily_reminder_time)
        ? body.daily_reminder_time
        : current.daily_reminder_time,
    browser_notifications_enabled:
      typeof body.browser_notifications_enabled === 'boolean'
        ? body.browser_notifications_enabled
        : current.browser_notifications_enabled,
    deadline_alerts_enabled:
      typeof body.deadline_alerts_enabled === 'boolean'
        ? body.deadline_alerts_enabled
        : current.deadline_alerts_enabled,
  };

  const userIdx = db.users.findIndex((u) => u.id === userId);
  if (userIdx !== -1) {
    db.users[userIdx] = {
      ...db.users[userIdx],
      ...nextSettings,
      updated_at: new Date().toISOString(),
    };
  } else {
    db.notification_settings = nextSettings;
  }

  writeDb(db);
  res.json(nextSettings);
});
