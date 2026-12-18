import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Menu,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import { NAV_ITEMS } from './navigation';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/contexts/ThemeContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { cn } from '@/lib/utils';
import type { NavSection, NotificationType } from '@/types';

interface HeaderProps {
  activeSection: NavSection;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenMobileMenu: () => void;
  onOpenNewTask: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenTaskById?: (taskId: string) => void;
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'overdue':
      return <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />;
    case 'deadline':
      return <CalendarClock className="h-3.5 w-3.5 text-amber-500" />;
    case 'daily_reminder':
      return <Sparkles className="h-3.5 w-3.5 text-indigo-500" />;
    default:
      return <Bell className="h-3.5 w-3.5 text-slate-500" />;
  }
}

export function Header({
  activeSection,
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  onOpenNewTask,
  onNavigate,
  onOpenTaskById,
}: HeaderProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useNotifications();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-zinc-800 dark:bg-zinc-950/90">
      {/* Left: Mobile Trigger + Title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900 sm:text-base dark:text-zinc-100">
            {currentNav?.label ?? 'SmartTask'}
          </h1>
        </div>
      </div>

      {/* Center/Right: Search + Actions */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks, tags, categories..."
            aria-label="Search tasks"
            className="h-9 w-64 rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-500"
          />
        </div>

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Open notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold tabular-nums text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-88 max-w-[90vw] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-zinc-800">
                <div>
                  <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    Notifications
                  </span>
                  <span className="ml-2 text-[11px] tabular-nums text-slate-400 dark:text-zinc-500">
                    {unreadCount} unread
                  </span>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllAsRead()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 space-y-1.5 overflow-y-auto py-2.5">
                {notifications.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                      All caught up
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      Deadline alerts, overdue warnings, and daily reminders appear here.
                    </p>
                  </div>
                ) : (
                  notifications.slice(0, 15).map((item) => (
                    <div
                      key={item.id}
                      className={cn(
                        'flex items-start justify-between gap-2 rounded-lg border p-2.5 transition-colors',
                        item.is_read
                          ? 'border-transparent bg-slate-50/40 opacity-70 dark:bg-zinc-950/30'
                          : 'border-indigo-100 bg-indigo-50/40 dark:border-indigo-900/40 dark:bg-indigo-950/20'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!item.is_read) void markAsRead(item.id);
                          if (item.task_id && onOpenTaskById) {
                            onOpenTaskById(item.task_id);
                            setNotifOpen(false);
                          }
                        }}
                        className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer"
                      >
                        <span className="mt-0.5 shrink-0">
                          {getNotificationIcon(item.type)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            {item.title}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-zinc-400">
                            {item.message}
                          </p>
                        </div>
                      </button>

                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={() => void markAsRead(item.id)}
                          title="Mark as read"
                          aria-label="Mark notification as read"
                          className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  onNavigate('settings');
                }}
                className="w-full rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Notification preferences
              </button>
            </div>
          )}
        </div>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Primary Action */}
        <Button
          variant="primary"
          size="md"
          icon={<Plus className="h-4 w-4" />}
          onClick={onOpenNewTask}
        >
          <span className="hidden sm:inline">New Task</span>
          <span className="sm:hidden">New</span>
        </Button>
      </div>
    </header>
  );
}
