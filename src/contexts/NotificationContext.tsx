import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useTasks } from '@/contexts/TaskContext';
import { useToast } from '@/contexts/ToastContext';
import { notificationService } from '@/services/notificationService';
import type { AppNotification, NotificationSettings, Task } from '@/types';

export type BrowserPermissionState = NotificationPermission | 'unsupported';

const ANDROID_CHANNEL_ID = 'smarttask-alerts';
const DAILY_REMINDER_NOTIF_ID = 900001;

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  settings: NotificationSettings;
  permissionState: BrowserPermissionState;
  isNativeMobile: boolean;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  updateSettings: (patch: Partial<NotificationSettings>) => Promise<void>;
  requestBrowserPermission: () => Promise<BrowserPermissionState>;
  sendTestBrowserNotification: () => void;
  syncNow: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined
);

function getWebPermission(): BrowserPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

function hashToIntId(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 800000) + 1000;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { tasks, loading: tasksLoading } = useTasks();
  const { addToast } = useToast();

  const isNativeMobile =
    typeof window !== 'undefined' && Capacitor.isNativePlatform();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [settings, setSettings] = useState<NotificationSettings>({
    daily_reminder_enabled: true,
    daily_reminder_time: '09:00',
    browser_notifications_enabled: false,
    deadline_alerts_enabled: true,
  });
  const [permissionState, setPermissionState] = useState<BrowserPermissionState>(
    () => (isNativeMobile ? 'default' : getWebPermission())
  );

  const dispatchedIds = useRef<Set<string>>(new Set());

  // Register Service Worker on web/mobile browsers for Android Chrome notification center support
  useEffect(() => {
    if (isNativeMobile || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      // ignore registration failure in unsupported contexts
    });
  }, [isNativeMobile]);

  // Initialize native Android notification channel & check current permission
  useEffect(() => {
    if (!isNativeMobile) return;

    let active = true;
    async function initNativeNotifications() {
      try {
        await LocalNotifications.createChannel({
          id: ANDROID_CHANNEL_ID,
          name: 'SmartTask Alerts & Deadlines',
          description: 'Task deadlines, overdue alerts, and daily productivity briefings',
          importance: 4,
          visibility: 1,
        });
        let perm = await LocalNotifications.checkPermissions();
        if (!active) return;

        // Automatically prompt Android 13+ notification permission on first launch in app
        if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
          perm = await LocalNotifications.requestPermissions();
          if (!active) return;
        }

        const mapped: BrowserPermissionState =
          perm.display === 'granted'
            ? 'granted'
            : perm.display === 'denied'
              ? 'denied'
              : 'default';
        setPermissionState(mapped);

        if (mapped === 'granted') {
          void notificationService
            .updateSettings({ browser_notifications_enabled: true })
            .catch(() => {});
        }
      } catch {
        if (active) setPermissionState('unsupported');
      }
    }

    void initNativeNotifications();
    return () => {
      active = false;
    };
  }, [isNativeMobile]);

  // Schedule offline/background Android notifications for daily reminder & upcoming deadlines
  const scheduleNativeReminders = useCallback(
    async (currentTasks: Task[], currentSettings: NotificationSettings) => {
      if (!isNativeMobile) return;
      try {
        const perm = await LocalNotifications.checkPermissions();
        if (perm.display !== 'granted') return;

        // Clear previously scheduled task/daily reminders before rescheduling
        const pending = await LocalNotifications.getPending();
        const managedIds = pending.notifications
          .filter(
            (n) =>
              n.id === DAILY_REMINDER_NOTIF_ID ||
              (n.id >= 1000 && n.id < 801000)
          )
          .map((n) => ({ id: n.id }));
        if (managedIds.length > 0) {
          await LocalNotifications.cancel({ notifications: managedIds });
        }

        const toSchedule: Parameters<typeof LocalNotifications.schedule>[0]['notifications'] = [];

        if (currentSettings.daily_reminder_enabled) {
          const [hh, mm] = (currentSettings.daily_reminder_time || '09:00')
            .split(':')
            .map(Number);
          const activeCount = currentTasks.filter(
            (t) => t.status !== 'completed'
          ).length;

          toSchedule.push({
            id: DAILY_REMINDER_NOTIF_ID,
            title: 'SmartTask Daily Briefing',
            body:
              activeCount > 0
                ? `You have ${activeCount} open task(s) scheduled. Review today's priorities.`
                : 'Plan your priorities for today in SmartTask.',
            channelId: ANDROID_CHANNEL_ID,
            smallIcon: 'ic_stat_smarttask',
            schedule: {
              on: {
                hour: Number.isFinite(hh) ? hh : 9,
                minute: Number.isFinite(mm) ? mm : 0,
              },
              repeats: true,
              allowWhileIdle: true,
            },
          });
        }

        if (currentSettings.deadline_alerts_enabled) {
          const now = Date.now();
          for (const task of currentTasks) {
            if (task.status === 'completed' || !task.due_date) continue;
            const [y, m, d] = task.due_date.split('-').map(Number);
            if (!y || !m || !d) continue;
            const fireAt = new Date(y, m - 1, d, 9, 0, 0);
            if (fireAt.getTime() > now) {
              toSchedule.push({
                id: hashToIntId(`due-${task.id}`),
                title: 'Task Deadline Today',
                body: `"${task.title}" is due today (${task.due_date}).`,
                channelId: ANDROID_CHANNEL_ID,
                extra: { taskId: task.id },
                schedule: {
                  at: fireAt,
                  allowWhileIdle: true,
                },
              });
            }
          }
        }

        if (toSchedule.length > 0) {
          await LocalNotifications.schedule({ notifications: toSchedule });
        }
      } catch {
        // ignore native scheduling errors on unsupported emulators
      }
    },
    [isNativeMobile]
  );

  const fireSystemAlert = useCallback(
    async (id: string, title: string, body: string, taskId?: string | null) => {
      if (isNativeMobile) {
        try {
          let perm = await LocalNotifications.checkPermissions();
          if (perm.display !== 'granted') {
            perm = await LocalNotifications.requestPermissions();
          }
          if (perm.display !== 'granted') return;

          // Omit `schedule` so Android posts immediately to the status/notification bar via NotificationManager
          await LocalNotifications.schedule({
            notifications: [
              {
                id: hashToIntId(id),
                title,
                body,
                channelId: ANDROID_CHANNEL_ID,
                smallIcon: 'ic_stat_smarttask',
                extra: taskId ? { taskId } : undefined,
              },
            ],
          });
        } catch {
          // ignore native schedule errors
        }
        return;
      }

      if (
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        window.Notification.permission !== 'granted'
      ) {
        return;
      }

      // Prefer ServiceWorkerRegistration.showNotification (required by Android Chrome to post to mobile notification center)
      if ('serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.ready;
          await registration.showNotification(title, {
            body,
            icon: '/icon.svg',
            badge: '/icon.svg',
            tag: id,
          });
          return;
        } catch {
          // fallback to standard Notification constructor below
        }
      }

      try {
        new window.Notification(title, { body, icon: '/icon.svg' });
      } catch {
        // Ignore browser notification constructor blocks in restricted contexts
      }
    },
    [isNativeMobile]
  );

  const syncNow = useCallback(async () => {
    if (tasksLoading) return;
    try {
      const payload = await notificationService.list();
      setSettings(payload.settings);
      const synced = await notificationService.sync(tasks, payload.settings);
      setNotifications(synced.notifications);

      if (isNativeMobile) {
        await scheduleNativeReminders(tasks, payload.settings);
      }

      const canNotify = isNativeMobile
        ? permissionState === 'granted'
        : payload.settings.browser_notifications_enabled &&
          getWebPermission() === 'granted';

      if (canNotify) {
        for (const item of synced.newlyCreated) {
          if (!dispatchedIds.current.has(item.id)) {
            dispatchedIds.current.add(item.id);
            await fireSystemAlert(item.id, item.title, item.message, item.task_id);
          }
        }
      }
    } catch {
      // keep silent during background polling
    }
  }, [
    tasks,
    tasksLoading,
    isNativeMobile,
    permissionState,
    scheduleNativeReminders,
    fireSystemAlert,
  ]);

  useEffect(() => {
    void syncNow();
  }, [syncNow]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void syncNow();
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [syncNow]);

  const markAsRead = useCallback(async (id: string) => {
    await notificationService.markAsRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(async () => {
    await notificationService.markAllAsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    addToast({
      variant: 'success',
      title: 'All notifications marked as read',
    });
  }, [addToast]);

  const updateSettings = useCallback(
    async (patch: Partial<NotificationSettings>) => {
      const updated = await notificationService.updateSettings(patch);
      setSettings(updated);
      if (isNativeMobile) {
        await scheduleNativeReminders(tasks, updated);
      }
      addToast({
        variant: 'success',
        title: 'Notification preferences saved',
      });
    },
    [addToast, isNativeMobile, scheduleNativeReminders, tasks]
  );

  const requestBrowserPermission =
    useCallback(async (): Promise<BrowserPermissionState> => {
      if (isNativeMobile) {
        try {
          const res = await LocalNotifications.requestPermissions();
          const mapped: BrowserPermissionState =
            res.display === 'granted'
              ? 'granted'
              : res.display === 'denied'
                ? 'denied'
                : 'default';
          setPermissionState(mapped);

          if (mapped === 'granted') {
            const updated = await notificationService.updateSettings({
              browser_notifications_enabled: true,
            });
            setSettings(updated);
            await scheduleNativeReminders(tasks, updated);
            await fireSystemAlert(
              `welcome-${Date.now()}`,
              'SmartTask Notifications Enabled',
              'Deadline alerts and daily reminders will appear in your mobile notification center.'
            );
            addToast({
              variant: 'success',
              title: 'Mobile notifications enabled',
            });
          } else {
            await notificationService.updateSettings({
              browser_notifications_enabled: false,
            });
            addToast({
              variant: 'warning',
              title: 'Notification permission denied',
              description: 'Enable notifications for SmartTask in Android App Settings.',
            });
          }
          return mapped;
        } catch {
          setPermissionState('unsupported');
          return 'unsupported';
        }
      }

      if (typeof window === 'undefined' || !('Notification' in window)) {
        setPermissionState('unsupported');
        addToast({
          variant: 'warning',
          title: 'Browser notifications unsupported',
          description: 'This browser does not support desktop Web Notifications.',
        });
        return 'unsupported';
      }

      let result: BrowserPermissionState = 'denied';
      try {
        result = await window.Notification.requestPermission();
      } catch {
        setPermissionState('unsupported');
        addToast({
          variant: 'info',
          title: 'Desktop notifications unavailable',
          description: 'In-app deadline alerts remain active.',
        });
        return 'unsupported';
      }
      setPermissionState(result);

      if (result === 'granted') {
        const updated = await notificationService.updateSettings({
          browser_notifications_enabled: true,
        });
        setSettings(updated);
        await fireSystemAlert(
          `welcome-${Date.now()}`,
          'SmartTask Notifications Enabled',
          'You will now receive deadline alerts and daily reminders.'
        );
        addToast({
          variant: 'success',
          title: 'Browser notifications enabled',
        });
      } else if (result === 'denied') {
        await notificationService.updateSettings({
          browser_notifications_enabled: false,
        });
        addToast({
          variant: 'warning',
          title: 'Permission denied',
          description:
            'Enable notifications in your browser site settings to receive desktop alerts.',
        });
      }

      return result;
    }, [
      isNativeMobile,
      addToast,
      fireSystemAlert,
      scheduleNativeReminders,
      tasks,
    ]);

  const sendTestBrowserNotification = useCallback(() => {
    const granted = isNativeMobile
      ? permissionState === 'granted'
      : getWebPermission() === 'granted';

    if (!granted) {
      addToast({
        variant: 'warning',
        title: 'Permission required',
        description: isNativeMobile
          ? 'Tap "Enable Mobile Notifications" first.'
          : 'Grant browser notification permission first.',
      });
      return;
    }

    void fireSystemAlert(
      `test-${Date.now()}`,
      'SmartTask Test Alert',
      isNativeMobile
        ? 'Mobile notification center alerts are active!'
        : 'Deadline and daily reminder alerts are working properly.'
    );
    addToast({
      variant: 'info',
      title: isNativeMobile
        ? 'Sent to mobile notification center'
        : 'Test browser notification dispatched',
    });
  }, [isNativeMobile, permissionState, addToast, fireSystemAlert]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        settings,
        permissionState,
        isNativeMobile,
        markAsRead,
        markAllAsRead,
        updateSettings,
        requestBrowserPermission,
        sendTestBrowserNotification,
        syncNow,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return ctx;
}
