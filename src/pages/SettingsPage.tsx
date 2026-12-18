import { useEffect, useState, type FormEvent } from 'react';
import {
  Bell,
  CheckCheck,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useTheme, type ThemeMode } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAuth } from '@/contexts/AuthContext';

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { addToast } = useToast();
  const { user, profile, authMode, updateProfile, updatePassword, signOut } =
    useAuth();
  const {
    notifications,
    unreadCount,
    settings,
    permissionState,
    isNativeMobile,
    updateSettings,
    requestBrowserPermission,
    sendTestBrowserNotification,
    markAllAsRead,
    syncNow,
  } = useNotifications();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
  }, [profile?.full_name]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      await updateProfile(fullName);
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Could not update profile',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      addToast({
        variant: 'warning',
        title: 'Password too short',
        description: 'Password must be at least 6 characters.',
      });
      return;
    }
    try {
      setUpdatingPassword(true);
      await updatePassword(newPassword, user?.email);
      setNewPassword('');
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Could not update password',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setUpdatingPassword(false);
    }
  };

  const permissionBadge =
    permissionState === 'granted'
      ? { variant: 'emerald' as const, label: isNativeMobile ? 'Mobile Granted' : 'Browser Granted' }
      : permissionState === 'denied'
        ? { variant: 'rose' as const, label: isNativeMobile ? 'Mobile Blocked' : 'Browser Blocked' }
        : permissionState === 'unsupported'
          ? { variant: 'neutral' as const, label: 'Unsupported' }
          : { variant: 'amber' as const, label: 'Permission Not Set' };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Settings"
        description="Manage profile, appearance, notification rules, and account security."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<LogOut className="h-3.5 w-3.5" />}
            onClick={() => void signOut()}
          >
            Sign Out
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* User Profile */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="h-4 w-4 text-indigo-500" />
                User Profile
              </CardTitle>
              <CardDescription>
                Account identity and display details
              </CardDescription>
            </div>
            <Badge variant={authMode === 'supabase' ? 'emerald' : 'neutral'}>
              {authMode === 'supabase' ? 'Supabase Auth' : 'Local Auth'}
            </Badge>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email ?? ''}
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-500"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-fullname"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Full Name
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <Button type="submit" variant="primary" size="sm" loading={savingProfile}>
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Security & Password */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-500" />
                Account Security
              </CardTitle>
              <CardDescription>
                Update your password and manage your active session
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label
                  htmlFor="settings-new-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  New Password
                </label>
                <input
                  id="settings-new-password"
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  loading={updatingPassword}
                >
                  Update Password
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  onClick={() => void signOut()}
                >
                  Sign Out of Workspace
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Appearance Settings */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Appearance &amp; Theme</CardTitle>
              <CardDescription>
                Choose how SmartTask looks across desktop and mobile
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2.5">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setTheme(option.value);
                      addToast({
                        variant: 'success',
                        title: 'Theme updated',
                        description: `Workspace appearance set to ${option.label}.`,
                      });
                    }}
                    className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Notification Settings */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-indigo-500" />
                Notification Rules &amp; Browser Alerts
              </CardTitle>
              <CardDescription>
                Configure deadline alerts, overdue warnings, and daily reminders
              </CardDescription>
            </div>
            <Badge variant={permissionBadge.variant}>{permissionBadge.label}</Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 p-3 dark:border-zinc-800">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Deadline &amp; Overdue Alerts
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Notify when tasks are due today, tomorrow, or past due
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.deadline_alerts_enabled}
                onChange={(e) =>
                  void updateSettings({ deadline_alerts_enabled: e.target.checked })
                }
                className="h-4 w-4 accent-indigo-600 cursor-pointer"
              />
            </label>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 p-3 dark:border-zinc-800">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Daily Reminder Briefing
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Daily summary of open and scheduled tasks
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="time"
                  aria-label="Daily reminder time"
                  value={settings.daily_reminder_time}
                  onChange={(e) =>
                    void updateSettings({ daily_reminder_time: e.target.value })
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
                />
                <input
                  type="checkbox"
                  aria-label="Enable daily reminder"
                  checked={settings.daily_reminder_enabled}
                  onChange={(e) =>
                    void updateSettings({ daily_reminder_enabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-indigo-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {permissionState !== 'granted' ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void requestBrowserPermission()}
                >
                  {isNativeMobile
                    ? 'Enable Mobile Notifications'
                    : 'Enable Browser Notifications'}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={sendTestBrowserNotification}
                >
                  Send Test Alert
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => void syncNow()}
              >
                Check Deadlines Now
              </Button>

              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<CheckCheck className="h-3.5 w-3.5" />}
                  onClick={() => void markAllAsRead()}
                >
                  Mark {unreadCount} Read
                </Button>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Total recorded alerts:{' '}
              <span className="tabular-nums">{notifications.length}</span> (
              {unreadCount} unread)
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
