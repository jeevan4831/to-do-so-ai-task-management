import { useMemo } from 'react';
import { CalendarRange, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { TaskListView } from '@/components/tasks/TaskListView';
import { useTasks } from '@/contexts/TaskContext';
import { formatDateISO, getTodayISO } from '@/lib/utils';
import type { Task } from '@/types';

interface UpcomingPageProps {
  onSelectTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onOpenNewTask: (defaultDueDate?: string) => void;
}

export function UpcomingPage({
  onSelectTask,
  onEditTask,
  onOpenNewTask,
}: UpcomingPageProps) {
  const { tasks } = useTasks();

  const { tomorrow, nextWeek, later, tomorrowISO } = useMemo(() => {
    const today = new Date();
    const tmrw = new Date(today);
    tmrw.setDate(today.getDate() + 1);
    const weekEnd = new Date(today);
    weekEnd.setDate(today.getDate() + 7);

    const todayStr = getTodayISO();
    const tmrwStr = formatDateISO(tmrw);
    const weekEndStr = formatDateISO(weekEnd);

    const activeUpcoming = tasks
      .filter((t) => t.status !== 'completed' && t.due_date && t.due_date > todayStr)
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));

    return {
      tomorrowISO: tmrwStr,
      tomorrow: activeUpcoming.filter((t) => t.due_date === tmrwStr),
      nextWeek: activeUpcoming.filter(
        (t) => t.due_date && t.due_date > tmrwStr && t.due_date <= weekEndStr
      ),
      later: activeUpcoming.filter((t) => t.due_date && t.due_date > weekEndStr),
    };
  }, [tasks]);

  const totalCount = tomorrow.length + nextWeek.length + later.length;

  return (
    <div>
      <PageHeader
        title="Upcoming"
        description="Forward-looking schedule of upcoming deadlines and deliverables."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="neutral">{totalCount} Scheduled</Badge>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onOpenNewTask(tomorrowISO)}
            >
              Schedule Task
            </Button>
          </div>
        }
      />

      {totalCount === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={<CalendarRange className="h-5 w-5" />}
              title="No upcoming deadlines"
              description="Assign a future deadline to any task to view it organized by Tomorrow, Next 7 Days, and Later."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => onOpenNewTask(tomorrowISO)}
                >
                  Schedule Upcoming Task
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {tomorrow.length > 0 && (
            <section>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Tomorrow ({tomorrow.length})
              </h3>
              <TaskListView
                tasks={tomorrow}
                onSelectTask={onSelectTask}
                onEditTask={onEditTask}
                onOpenNewTask={() => onOpenNewTask(tomorrowISO)}
                showFilters={false}
              />
            </section>
          )}

          {nextWeek.length > 0 && (
            <section>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Next 7 Days ({nextWeek.length})
              </h3>
              <TaskListView
                tasks={nextWeek}
                onSelectTask={onSelectTask}
                onEditTask={onEditTask}
                onOpenNewTask={() => onOpenNewTask(tomorrowISO)}
                showFilters={false}
              />
            </section>
          )}

          {later.length > 0 && (
            <section>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Later ({later.length})
              </h3>
              <TaskListView
                tasks={later}
                onSelectTask={onSelectTask}
                onEditTask={onEditTask}
                onOpenNewTask={() => onOpenNewTask(tomorrowISO)}
                showFilters={false}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
