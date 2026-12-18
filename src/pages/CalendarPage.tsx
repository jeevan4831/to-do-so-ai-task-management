import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  DayCalendarView,
  MonthCalendarGrid,
  WeekCalendarGrid,
} from '@/components/calendar/CalendarGridViews';
import {
  formatCalendarHeading,
  formatDayISO,
  getTasksForDate,
  shiftAnchorDate,
  type CalendarViewMode,
} from '@/components/calendar/calendarUtils';
import {
  formatShortDate,
  isTaskOverdue,
  PRIORITY_CONFIG,
} from '@/components/tasks/taskHelpers';
import { useTasks } from '@/contexts/TaskContext';
import { getTodayISO } from '@/lib/utils';
import type { Task } from '@/types';

interface CalendarPageProps {
  onSelectTask: (task: Task) => void;
  onOpenNewTask: (defaultDueDate?: string) => void;
}

export function CalendarPage({
  onSelectTask,
  onOpenNewTask,
}: CalendarPageProps) {
  const { tasks } = useTasks();
  const [view, setView] = useState<CalendarViewMode>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedDateISO, setSelectedDateISO] = useState<string>(() => getTodayISO());

  const todayISO = getTodayISO();

  const selectedDayTasks = useMemo(
    () => getTasksForDate(tasks, selectedDateISO),
    [tasks, selectedDateISO]
  );

  const { overdueTasks, upcomingDeadlines } = useMemo(() => {
    const overdue = tasks
      .filter((t) => isTaskOverdue(t, todayISO))
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    const upcoming = tasks
      .filter((t) => t.status !== 'completed' && t.due_date && t.due_date >= todayISO)
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    return { overdueTasks: overdue, upcomingDeadlines: upcoming };
  }, [tasks, todayISO]);

  const handleSelectDate = (iso: string) => {
    setSelectedDateISO(iso);
    const [y, m, d] = iso.split('-').map(Number);
    if (y && m && d) {
      setAnchorDate(new Date(y, m - 1, d));
    }
  };

  const handleToday = () => {
    const now = new Date();
    setAnchorDate(now);
    setSelectedDateISO(formatDayISO(now));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar & Scheduling"
        description="Synchronized daily, weekly, and monthly views with deadline and overdue tracking."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
              {(['day', 'week', 'month'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    view === mode
                      ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onOpenNewTask(selectedDateISO)}
            >
              Schedule Task
            </Button>
          </>
        }
      />

      {/* Calendar Navigation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleToday}>
            Today
          </Button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAnchorDate((prev) => shiftAnchorDate(prev, view, -1))}
              aria-label="Previous period"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate((prev) => shiftAnchorDate(prev, view, 1))}
              aria-label="Next period"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h3 className="ml-2 text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
            {formatCalendarHeading(anchorDate, view)}
          </h3>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {overdueTasks.length > 0 && (
            <Badge variant="rose">
              <AlertTriangle className="h-3 w-3" />
              {overdueTasks.length} Overdue
            </Badge>
          )}
          <Badge variant="neutral">
            <CalendarDays className="h-3 w-3" />
            Selected: {selectedDateISO}
          </Badge>
        </div>
      </div>

      {/* Main Calendar + Side Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="xl:col-span-3">
          {view === 'month' && (
            <MonthCalendarGrid
              anchorDate={anchorDate}
              selectedDateISO={selectedDateISO}
              tasks={tasks}
              onSelectDate={handleSelectDate}
              onSelectTask={onSelectTask}
              onScheduleOnDate={onOpenNewTask}
            />
          )}
          {view === 'week' && (
            <WeekCalendarGrid
              anchorDate={anchorDate}
              selectedDateISO={selectedDateISO}
              tasks={tasks}
              onSelectDate={handleSelectDate}
              onSelectTask={onSelectTask}
              onScheduleOnDate={onOpenNewTask}
            />
          )}
          {view === 'day' && (
            <DayCalendarView
              anchorDate={anchorDate}
              tasks={tasks}
              onSelectTask={onSelectTask}
              onScheduleOnDate={onOpenNewTask}
            />
          )}
        </div>

        {/* Right Side Details & Deadlines */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Date Details</CardTitle>
                <CardDescription className="tabular-nums">
                  {selectedDateISO} ({selectedDayTasks.length})
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onOpenNewTask(selectedDateISO)}
              >
                Add
              </Button>
            </CardHeader>
            <CardContent>
              {selectedDayTasks.length === 0 ? (
                <EmptyState
                  icon={<Clock className="h-4 w-4" />}
                  title="No tasks on this date"
                  description="Click Add to schedule a task for this date."
                />
              ) : (
                <div className="space-y-2">
                  {selectedDayTasks.map((task) => {
                    const pCfg = PRIORITY_CONFIG[task.priority];
                    const overdue = isTaskOverdue(task, todayISO);
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="w-full rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 text-left transition-colors hover:border-indigo-300 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-indigo-700 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-xs font-medium ${
                              task.status === 'completed'
                                ? 'line-through text-slate-400'
                                : 'text-slate-800 dark:text-zinc-200'
                            }`}
                          >
                            {task.title}
                          </span>
                          <Badge variant={pCfg.badgeVariant}>{pCfg.label}</Badge>
                        </div>
                        {overdue && (
                          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            <AlertTriangle className="h-3 w-3" />
                            Overdue
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Upcoming Deadlines</CardTitle>
                <CardDescription>Active tasks ordered by due date</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {overdueTasks.length === 0 && upcomingDeadlines.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  No active deadlines scheduled.
                </p>
              ) : (
                <div className="space-y-2">
                  {overdueTasks.slice(0, 3).map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/60 px-2.5 py-2 text-left dark:border-rose-900/60 dark:bg-rose-950/30 cursor-pointer"
                    >
                      <span className="truncate text-xs font-medium text-rose-800 dark:text-rose-200">
                        {task.title}
                      </span>
                      <span className="shrink-0 text-[11px] font-medium tabular-nums text-rose-600 dark:text-rose-400">
                        {formatShortDate(task.due_date)}
                      </span>
                    </button>
                  ))}

                  {upcomingDeadlines.slice(0, 5).map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-2.5 py-2 text-left hover:bg-slate-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50 cursor-pointer"
                    >
                      <span className="truncate text-xs font-medium text-slate-800 dark:text-zinc-200">
                        {task.title}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                        {formatShortDate(task.due_date)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
