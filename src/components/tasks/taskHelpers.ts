import { getTodayISO } from '@/lib/utils';
import type { Task, TaskPriority, TaskStatus } from '@/types';

export const PRIORITY_CONFIG: Record<
  TaskPriority,
  {
    label: string;
    rank: number;
    badgeVariant: 'neutral' | 'sky' | 'amber' | 'rose';
    dotClass: string;
  }
> = {
  low: {
    label: 'Low',
    rank: 1,
    badgeVariant: 'neutral',
    dotClass: 'bg-slate-400',
  },
  medium: {
    label: 'Medium',
    rank: 2,
    badgeVariant: 'sky',
    dotClass: 'bg-sky-500',
  },
  high: {
    label: 'High',
    rank: 3,
    badgeVariant: 'amber',
    dotClass: 'bg-amber-500',
  },
  urgent: {
    label: 'Urgent',
    rank: 4,
    badgeVariant: 'rose',
    dotClass: 'bg-rose-500',
  },
};

export const STATUS_CONFIG: Record<
  TaskStatus,
  {
    label: string;
    badgeVariant: 'neutral' | 'indigo' | 'emerald';
  }
> = {
  todo: { label: 'To Do', badgeVariant: 'neutral' },
  in_progress: { label: 'In Progress', badgeVariant: 'indigo' },
  completed: { label: 'Completed', badgeVariant: 'emerald' },
};

export function isTaskOverdue(task: Task, todayISO = getTodayISO()): boolean {
  if (!task.due_date || task.status === 'completed') return false;
  return task.due_date < todayISO;
}

export function isTaskDueToday(task: Task, todayISO = getTodayISO()): boolean {
  if (task.status === 'completed') return false;
  return task.due_date === todayISO || task.start_date === todayISO;
}

export function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(dt);
}

export type TaskSortField = 'created_at' | 'due_date' | 'priority' | 'title';
export type SortDirection = 'asc' | 'desc';

export function sortTasks(
  tasks: Task[],
  field: TaskSortField,
  direction: SortDirection
): Task[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...tasks].sort((a, b) => {
    switch (field) {
      case 'priority':
        return (PRIORITY_CONFIG[a.priority].rank - PRIORITY_CONFIG[b.priority].rank) * dir;
      case 'due_date': {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date) * dir;
      }
      case 'title':
        return a.title.localeCompare(b.title) * dir;
      case 'created_at':
      default:
        return a.created_at.localeCompare(b.created_at) * dir;
    }
  });
}
