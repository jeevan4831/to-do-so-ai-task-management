import { supabase } from '@/lib/supabase';
import { formatDateISO, getTodayISO } from '@/lib/utils';
import type { AppNotification, NotificationSettings, Task } from '@/types';
import { apiRequest, resolveBackendMode } from './apiClient';

const DEFAULT_SETTINGS: NotificationSettings = {
  daily_reminder_enabled: true,
  daily_reminder_time: '09:00',
  browser_notifications_enabled: false,
  deadline_alerts_enabled: true,
};

export interface NotificationsPayload {
  notifications: AppNotification[];
  settings: NotificationSettings;
}

export const notificationService = {
  async list(): Promise<NotificationsPayload> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const [{ data: notifs, error: notifErr }, { data: profile }] =
        await Promise.all([
          supabase
            .from('notifications')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100),
          supabase
            .from('profiles')
            .select(
              'daily_reminder_enabled, daily_reminder_time, browser_notifications_enabled'
            )
            .eq('id', userId)
            .single(),
        ]);
      if (notifErr) throw new Error(notifErr.message);
      return {
        notifications: (notifs ?? []) as AppNotification[],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(profile ?? {}),
        },
      };
    }

    return apiRequest<NotificationsPayload>('/api/notifications');
  },

  async sync(
    tasks: Task[],
    settings: NotificationSettings
  ): Promise<{ notifications: AppNotification[]; newlyCreated: AppNotification[] }> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const todayISO = getTodayISO();
      const tmrw = new Date();
      tmrw.setDate(tmrw.getDate() + 1);
      const tomorrowISO = formatDateISO(tmrw);

      const { data: existingData, error: fetchErr } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (fetchErr) throw new Error(fetchErr.message);

      const existing = (existingData ?? []) as AppNotification[];
      const toInsert: Array<{
        user_id: string;
        task_id: string | null;
        type: string;
        title: string;
        message: string;
      }> = [];

      if (settings.deadline_alerts_enabled) {
        for (const task of tasks) {
          if (task.status === 'completed' || !task.due_date) continue;
          if (task.due_date < todayISO) {
            const exists = existing.some(
              (n) =>
                n.task_id === task.id &&
                n.type === 'overdue' &&
                n.created_at.slice(0, 10) === todayISO
            );
            if (!exists) {
              toInsert.push({
                user_id: userId,
                task_id: task.id,
                type: 'overdue',
                title: `Overdue: ${task.title}`,
                message: `Deadline was ${task.due_date}. Review priority or reschedule.`,
              });
            }
          } else if (task.due_date === todayISO || task.due_date === tomorrowISO) {
            const exists = existing.some(
              (n) =>
                n.task_id === task.id &&
                n.type === 'deadline' &&
                n.created_at.slice(0, 10) === todayISO
            );
            if (!exists) {
              const whenLabel = task.due_date === todayISO ? 'today' : 'tomorrow';
              toInsert.push({
                user_id: userId,
                task_id: task.id,
                type: 'deadline',
                title: `Upcoming deadline (${whenLabel})`,
                message: `"${task.title}" is due ${whenLabel} (${task.due_date}).`,
              });
            }
          }
        }
      }

      if (settings.daily_reminder_enabled) {
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        const activeCount = tasks.filter((t) => t.status !== 'completed').length;
        if (hhmm >= (settings.daily_reminder_time || '09:00') && activeCount > 0) {
          const existsDaily = existing.some(
            (n) =>
              n.type === 'daily_reminder' && n.created_at.slice(0, 10) === todayISO
          );
          if (!existsDaily) {
            const dueTodayCount = tasks.filter(
              (t) => t.status !== 'completed' && t.due_date === todayISO
            ).length;
            toInsert.push({
              user_id: userId,
              task_id: null,
              type: 'daily_reminder',
              title: 'Daily Productivity Briefing',
              message: `You have ${activeCount} open task(s) (${dueTodayCount} due today).`,
            });
          }
        }
      }

      let newlyCreated: AppNotification[] = [];
      if (toInsert.length > 0) {
        const { data: inserted, error: insertErr } = await supabase
          .from('notifications')
          .insert(toInsert)
          .select();
        if (insertErr) throw new Error(insertErr.message);
        newlyCreated = (inserted ?? []) as AppNotification[];
      }

      const combined = [...newlyCreated, ...existing].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
      return { notifications: combined, newlyCreated };
    }

    return apiRequest<{
      notifications: AppNotification[];
      newlyCreated: AppNotification[];
    }>('/api/notifications/sync', { method: 'POST' });
  },

  async markAsRead(id: string): Promise<void> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }

    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
  },

  async markAllAsRead(): Promise<void> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);
      if (error) throw new Error(error.message);
      return;
    }

    await apiRequest('/api/notifications/read-all', { method: 'POST' });
  },

  async updateSettings(
    patch: Partial<NotificationSettings>
  ): Promise<NotificationSettings> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...(patch.daily_reminder_enabled !== undefined
            ? { daily_reminder_enabled: patch.daily_reminder_enabled }
            : {}),
          ...(patch.daily_reminder_time !== undefined
            ? { daily_reminder_time: patch.daily_reminder_time }
            : {}),
          ...(patch.browser_notifications_enabled !== undefined
            ? { browser_notifications_enabled: patch.browser_notifications_enabled }
            : {}),
        })
        .eq('id', userId)
        .select(
          'daily_reminder_enabled, daily_reminder_time, browser_notifications_enabled'
        )
        .single();
      if (error) throw new Error(error.message);
      return { ...DEFAULT_SETTINGS, ...(data ?? {}), ...patch };
    }

    return apiRequest<NotificationSettings>('/api/notifications/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};
