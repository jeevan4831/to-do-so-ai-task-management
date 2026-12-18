import { formatDateISO } from '@/lib/utils';
import type { Task } from '@/types';

export type CalendarViewMode = 'day' | 'week' | 'month';

export function getMonthGridDays(anchor: Date): Date[] {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = firstOfMonth.getDay(); // 0 = Sunday
  const gridStart = new Date(year, month, 1 - startOffset);

  const lastOfMonth = new Date(year, month + 1, 0);
  const totalDaysInMonth = lastOfMonth.getDate();
  const neededCells = startOffset + totalDaysInMonth;
  const totalCells = neededCells <= 35 ? 35 : 42;

  return Array.from({ length: totalCells }, (_, idx) => {
    const dt = new Date(gridStart);
    dt.setDate(gridStart.getDate() + idx);
    return dt;
  });
}

export function getWeekDays(anchor: Date): Date[] {
  const dayOfWeek = anchor.getDay();
  const sunday = new Date(anchor);
  sunday.setDate(anchor.getDate() - dayOfWeek);

  return Array.from({ length: 7 }, (_, idx) => {
    const dt = new Date(sunday);
    dt.setDate(sunday.getDate() + idx);
    return dt;
  });
}

export function shiftAnchorDate(
  anchor: Date,
  view: CalendarViewMode,
  delta: number
): Date {
  const next = new Date(anchor);
  if (view === 'day') {
    next.setDate(anchor.getDate() + delta);
  } else if (view === 'week') {
    next.setDate(anchor.getDate() + delta * 7);
  } else {
    next.setMonth(anchor.getMonth() + delta);
  }
  return next;
}

export function formatCalendarHeading(anchor: Date, view: CalendarViewMode): string {
  if (view === 'day') {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(anchor);
  }

  if (view === 'week') {
    const week = getWeekDays(anchor);
    const start = week[0];
    const end = week[6];
    const startStr = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(start);
    const endStr = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(end);
    return `${startStr} – ${endStr}`;
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(anchor);
}

export function getTasksForDate(tasks: Task[], isoDate: string): Task[] {
  return tasks.filter((task) => {
    if (task.start_date && task.due_date) {
      return task.start_date <= isoDate && task.due_date >= isoDate;
    }
    if (task.due_date) {
      return task.due_date === isoDate;
    }
    if (task.start_date) {
      return task.start_date === isoDate;
    }
    return false;
  });
}

export function formatDayISO(date: Date): string {
  return formatDateISO(date);
}
