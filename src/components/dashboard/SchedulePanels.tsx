import { CalendarRange, CheckCircle2, Circle, Clock } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatShortDate, PRIORITY_CONFIG } from '@/components/tasks/taskHelpers';
import { useTasks } from '@/contexts/TaskContext';
import type { NavSection, Task } from '@/types';

interface SchedulePanelsProps {
  todayTasks: Task[];
  upcomingDeadlines: Task[];
  onSelectTask: (task: Task) => void;
  onNavigate: (section: NavSection) => void;
}

export function SchedulePanels({
  todayTasks,
  upcomingDeadlines,
  onSelectTask,
  onNavigate,
}: SchedulePanelsProps) {
  const { toggleTaskCompletion } = useTasks();

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Today's Tasks */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Today&rsquo;s Tasks</CardTitle>
            <CardDescription>Items scheduled or due today</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('today')}>
            View all
          </Button>
        </CardHeader>
        <CardContent>
          {todayTasks.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="No tasks due today"
              description="Tasks scheduled or due today will appear here for quick action."
              action={
                <Button variant="outline" size="sm" onClick={() => onNavigate('today')}>
                  Open Today View
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
              {todayTasks.slice(0, 6).map((task) => {
                const pCfg = PRIORITY_CONFIG[task.priority];
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void toggleTaskCompletion(task)}
                        aria-label={`Complete ${task.title}`}
                        className="shrink-0 text-slate-400 hover:text-indigo-600 cursor-pointer"
                      >
                        {task.status === 'completed' ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="truncate text-left text-xs font-medium text-slate-800 hover:text-indigo-600 dark:text-zinc-200 dark:hover:text-indigo-400 cursor-pointer"
                      >
                        {task.title}
                      </button>
                    </div>
                    <Badge variant={pCfg.badgeVariant}>{pCfg.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upcoming Deadlines */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Upcoming Deadlines</CardTitle>
            <CardDescription>Chronological queue of active due dates</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('upcoming')}>
            View all
          </Button>
        </CardHeader>
        <CardContent>
          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              icon={<CalendarRange className="h-5 w-5" />}
              title="No upcoming deadlines"
              description="Future task deadlines will appear sorted chronologically here."
              action={
                <Button variant="outline" size="sm" onClick={() => onNavigate('upcoming')}>
                  Open Upcoming
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
              {upcomingDeadlines.slice(0, 6).map((task) => {
                const pCfg = PRIORITY_CONFIG[task.priority];
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left first:pt-0 last:pb-0 hover:opacity-80 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-zinc-200">
                        {task.title}
                      </p>
                      {task.category && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          {task.category.name}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-zinc-400">
                        {formatShortDate(task.due_date)}
                      </span>
                      <Badge variant={pCfg.badgeVariant}>{pCfg.label}</Badge>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
