import { formatDateISO } from '@/lib/utils';
import type { Category, Task, TaskPriority } from '@/types';

export function buildDailyProductivity(tasks: Task[], daysCount = 14) {
  const today = new Date();
  const rows: Array<{
    iso: string;
    label: string;
    created: number;
    completed: number;
  }> = [];

  for (let offset = daysCount - 1; offset >= 0; offset--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - offset);
    const iso = formatDateISO(dt);
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(dt);

    rows.push({
      iso,
      label,
      created: tasks.filter((t) => t.created_at.slice(0, 10) === iso).length,
      completed: tasks.filter(
        (t) => t.completed_at && t.completed_at.slice(0, 10) === iso
      ).length,
    });
  }

  return rows;
}

export function buildWeeklyCompletion(tasks: Task[], weeksCount = 6) {
  const today = new Date();
  const currentDay = today.getDay();
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const thisMonday = new Date(today);
  thisMonday.setDate(today.getDate() + diffToMonday);

  const rows: Array<{
    label: string;
    completed: number;
    created: number;
  }> = [];

  for (let w = weeksCount - 1; w >= 0; w--) {
    const start = new Date(thisMonday);
    start.setDate(thisMonday.getDate() - w * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    const startISO = formatDateISO(start);
    const endISO = formatDateISO(end);
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(start);

    const created = tasks.filter((t) => {
      const d = t.created_at.slice(0, 10);
      return d >= startISO && d <= endISO;
    }).length;

    const completed = tasks.filter((t) => {
      if (!t.completed_at) return false;
      const d = t.completed_at.slice(0, 10);
      return d >= startISO && d <= endISO;
    }).length;

    rows.push({ label: `Wk ${label}`, completed, created });
  }

  return rows;
}

export function buildMonthlyCompletion(tasks: Task[], monthsCount = 6) {
  const today = new Date();
  const rows: Array<{
    label: string;
    completed: number;
    created: number;
  }> = [];

  for (let m = monthsCount - 1; m >= 0; m--) {
    const dt = new Date(today.getFullYear(), today.getMonth() - m, 1);
    const prefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: '2-digit',
    }).format(dt);

    rows.push({
      label,
      created: tasks.filter((t) => t.created_at.slice(0, 7) === prefix).length,
      completed: tasks.filter(
        (t) => t.completed_at && t.completed_at.slice(0, 7) === prefix
      ).length,
    });
  }

  return rows;
}

export function buildCategoryDistribution(tasks: Task[], categories: Category[]) {
  const map = new Map<
    string,
    { name: string; count: number; completed: number; color: string }
  >();

  for (const cat of categories) {
    map.set(cat.id, {
      name: cat.name,
      count: 0,
      completed: 0,
      color: cat.color || '#4f46e5',
    });
  }

  let uncategorizedCount = 0;
  let uncategorizedCompleted = 0;

  for (const task of tasks) {
    if (task.category_id && map.has(task.category_id)) {
      const entry = map.get(task.category_id)!;
      entry.count += 1;
      if (task.status === 'completed') entry.completed += 1;
    } else {
      uncategorizedCount += 1;
      if (task.status === 'completed') uncategorizedCompleted += 1;
    }
  }

  const rows = Array.from(map.values()).filter((r) => r.count > 0);
  if (uncategorizedCount > 0) {
    rows.push({
      name: 'Uncategorized',
      count: uncategorizedCount,
      completed: uncategorizedCompleted,
      color: '#94a3b8',
    });
  }

  return rows;
}

const PRIORITY_COLORS: Record<TaskPriority, { label: string; color: string }> = {
  urgent: { label: 'Urgent', color: '#e11d48' },
  high: { label: 'High', color: '#f59e0b' },
  medium: { label: 'Medium', color: '#0ea5e9' },
  low: { label: 'Low', color: '#64748b' },
};

export function buildPriorityDistribution(tasks: Task[]) {
  return (['urgent', 'high', 'medium', 'low'] as const).map((p) => ({
    priority: p,
    label: PRIORITY_COLORS[p].label,
    color: PRIORITY_COLORS[p].color,
    count: tasks.filter((t) => t.priority === p).length,
  }));
}

export function buildStatusBreakdown(tasks: Task[]) {
  const completed = tasks.filter((t) => t.status === 'completed').length;
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
  const todo = tasks.filter((t) => t.status === 'todo').length;
  const pending = todo + inProgress;
  const total = tasks.length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    completed,
    inProgress,
    todo,
    pending,
    total,
    completionRate,
    chartData: [
      { name: 'Completed', value: completed, color: '#10b981' },
      { name: 'In Progress', value: inProgress, color: '#6366f1' },
      { name: 'To Do (Pending)', value: todo, color: '#94a3b8' },
    ].filter((d) => d.value > 0),
  };
}
