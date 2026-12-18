import { AlertTriangle, CheckCircle2, Circle, ListChecks, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { isTaskOverdue, PRIORITY_CONFIG, STATUS_CONFIG } from '@/components/tasks/taskHelpers';
import { useTasks } from '@/contexts/TaskContext';
import { cn, getTodayISO } from '@/lib/utils';
import {
  formatDayISO,
  getMonthGridDays,
  getTasksForDate,
  getWeekDays,
} from './calendarUtils';
import type { Task } from '@/types';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface SharedGridProps {
  anchorDate: Date;
  selectedDateISO: string;
  tasks: Task[];
  onSelectDate: (iso: string) => void;
  onSelectTask: (task: Task) => void;
  onScheduleOnDate: (iso: string) => void;
}

export function MonthCalendarGrid({
  anchorDate,
  selectedDateISO,
  tasks,
  onSelectDate,
  onSelectTask,
  onScheduleOnDate,
}: SharedGridProps) {
  const days = getMonthGridDays(anchorDate);
  const currentMonth = anchorDate.getMonth();
  const todayISO = getTodayISO();

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 dark:border-zinc-800 dark:bg-zinc-950/60">
        {WEEKDAY_LABELS.map((day) => (
          <div
            key={day}
            className="px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-zinc-800/80">
        {days.map((date) => {
          const iso = formatDayISO(date);
          const inMonth = date.getMonth() === currentMonth;
          const isToday = iso === todayISO;
          const isSelected = iso === selectedDateISO;
          const dayTasks = getTasksForDate(tasks, iso);
          const hasOverdue = dayTasks.some((t) => isTaskOverdue(t, todayISO));

          return (
            <div
              key={iso}
              onClick={() => onSelectDate(iso)}
              className={cn(
                'group relative min-h-24 p-2 transition-colors cursor-pointer sm:min-h-28',
                !inMonth && 'bg-slate-50/50 dark:bg-zinc-950/40',
                isSelected && 'bg-indigo-50/50 ring-1 ring-inset ring-indigo-500/40 dark:bg-indigo-950/25',
                !isSelected && 'hover:bg-slate-50/80 dark:hover:bg-zinc-800/30'
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={cn(
                    'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums',
                    isToday
                      ? 'bg-indigo-600 font-semibold text-white'
                      : inMonth
                        ? 'text-slate-800 dark:text-zinc-200'
                        : 'text-slate-400 dark:text-zinc-600'
                  )}
                >
                  {date.getDate()}
                </span>

                <div className="flex items-center gap-1">
                  {hasOverdue && (
                    <span
                      title="Has overdue task"
                      className="h-2 w-2 rounded-full bg-rose-500"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onScheduleOnDate(iso);
                    }}
                    aria-label={`Schedule task on ${iso}`}
                    title={`Schedule on ${iso}`}
                    className="rounded p-0.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-1.5 space-y-1">
                {dayTasks.slice(0, 3).map((task) => {
                  const overdue = isTaskOverdue(task, todayISO);
                  const done = task.status === 'completed';
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTask(task);
                      }}
                      className={cn(
                        'flex w-full items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium transition-colors cursor-pointer',
                        done
                          ? 'bg-emerald-50 text-emerald-700 line-through dark:bg-emerald-950/50 dark:text-emerald-300'
                          : overdue
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-indigo-50/90 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60'
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 shrink-0 rounded-full',
                          PRIORITY_CONFIG[task.priority].dotClass
                        )}
                      />
                      <span className="truncate">{task.title}</span>
                    </button>
                  );
                })}
                {dayTasks.length > 3 && (
                  <p className="px-1 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                    +{dayTasks.length - 3} more
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WeekCalendarGrid({
  anchorDate,
  selectedDateISO,
  tasks,
  onSelectDate,
  onSelectTask,
  onScheduleOnDate,
}: SharedGridProps) {
  const { toggleTaskCompletion } = useTasks();
  const weekDays = getWeekDays(anchorDate);
  const todayISO = getTodayISO();

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
      {weekDays.map((date) => {
        const iso = formatDayISO(date);
        const isToday = iso === todayISO;
        const isSelected = iso === selectedDateISO;
        const dayTasks = getTasksForDate(tasks, iso);

        return (
          <div
            key={iso}
            onClick={() => onSelectDate(iso)}
            className={cn(
              'flex min-h-64 flex-col rounded-xl border bg-white p-3 transition-colors cursor-pointer dark:bg-zinc-900',
              isSelected
                ? 'border-indigo-500 ring-1 ring-indigo-500/30'
                : 'border-slate-200 dark:border-zinc-800'
            )}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-zinc-800">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  {WEEKDAY_LABELS[date.getDay()]}
                </p>
                <p
                  className={cn(
                    'text-sm font-semibold tabular-nums',
                    isToday
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-900 dark:text-zinc-100'
                  )}
                >
                  {date.getDate()}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onScheduleOnDate(iso);
                }}
                aria-label={`Schedule task on ${iso}`}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 space-y-2">
              {dayTasks.length === 0 ? (
                <p className="py-6 text-center text-[11px] text-slate-400 dark:text-zinc-600">
                  No tasks
                </p>
              ) : (
                dayTasks.map((task) => {
                  const overdue = isTaskOverdue(task, todayISO);
                  const pCfg = PRIORITY_CONFIG[task.priority];
                  return (
                    <div
                      key={task.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTask(task);
                      }}
                      className={cn(
                        'rounded-lg border p-2 text-xs transition-colors hover:border-indigo-300 dark:hover:border-indigo-700',
                        overdue
                          ? 'border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30'
                          : 'border-slate-200/80 bg-slate-50/70 dark:border-zinc-800 dark:bg-zinc-950/60'
                      )}
                    >
                      <div className="flex items-start gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleTaskCompletion(task);
                          }}
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600 cursor-pointer"
                          aria-label={`Toggle ${task.title}`}
                        >
                          {task.status === 'completed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Circle className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <span
                          className={cn(
                            'line-clamp-2 font-medium',
                            task.status === 'completed'
                              ? 'line-through text-slate-400 dark:text-zinc-500'
                              : 'text-slate-800 dark:text-zinc-200'
                          )}
                        >
                          {task.title}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-1">
                        <Badge variant={pCfg.badgeVariant}>{pCfg.label}</Badge>
                        {overdue && (
                          <AlertTriangle className="h-3 w-3 text-rose-500" />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DayCalendarView({
  anchorDate,
  tasks,
  onSelectTask,
  onScheduleOnDate,
}: Omit<SharedGridProps, 'selectedDateISO' | 'onSelectDate'>) {
  const { toggleTaskCompletion } = useTasks();
  const iso = formatDayISO(anchorDate);
  const todayISO = getTodayISO();
  const dayTasks = getTasksForDate(tasks, iso);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-zinc-800">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Daily Agenda ({dayTasks.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Tasks scheduled or due on {iso}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={<Plus className="h-3.5 w-3.5" />}
          onClick={() => onScheduleOnDate(iso)}
        >
          Schedule Task
        </Button>
      </div>

      {dayTasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-5 w-5" />}
          title="No tasks scheduled for this day"
          description="Schedule a task directly onto this date to organize your daily workload."
          action={
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onScheduleOnDate(iso)}
            >
              Add Task for {iso}
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {dayTasks.map((task) => {
            const overdue = isTaskOverdue(task, todayISO);
            const pCfg = PRIORITY_CONFIG[task.priority];
            const sCfg = STATUS_CONFIG[task.status];
            const subs = task.subtasks ?? [];
            const subsDone = subs.filter((s) => s.is_completed).length;

            return (
              <div
                key={task.id}
                onClick={() => onSelectTask(task)}
                className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between cursor-pointer dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:bg-zinc-800/40"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleTaskCompletion(task);
                    }}
                    className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600 cursor-pointer"
                    aria-label={`Toggle ${task.title}`}
                  >
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        'truncate text-sm font-medium',
                        task.status === 'completed'
                          ? 'line-through text-slate-400 dark:text-zinc-500'
                          : 'text-slate-900 dark:text-zinc-100'
                      )}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-zinc-400">
                        {task.description}
                      </p>
                    )}
                    {subs.length > 0 && (
                      <p className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                        Subtasks: {subsDone}/{subs.length}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-7 sm:pl-0">
                  {overdue && (
                    <Badge variant="rose">
                      <AlertTriangle className="h-3 w-3" />
                      Overdue
                    </Badge>
                  )}
                  <Badge variant={pCfg.badgeVariant}>{pCfg.label}</Badge>
                  <Badge variant={sCfg.badgeVariant}>{sCfg.label}</Badge>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
