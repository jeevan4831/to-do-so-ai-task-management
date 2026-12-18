import { useMemo } from 'react';
import { AlertTriangle, CalendarClock, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { TaskListView } from '@/components/tasks/TaskListView';
import { isTaskDueToday, isTaskOverdue } from '@/components/tasks/taskHelpers';
import { useTasks } from '@/contexts/TaskContext';
import { getTodayISO } from '@/lib/utils';
import type { Task } from '@/types';

interface TodayPageProps {
  onSelectTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onOpenNewTask: (defaultDueDate?: string) => void;
}

export function TodayPage({
  onSelectTask,
  onEditTask,
  onOpenNewTask,
}: TodayPageProps) {
  const { tasks } = useTasks();
  const todayISO = getTodayISO();

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const { overdueTasks, todayTasks } = useMemo(() => {
    const overdue = tasks.filter((t) => isTaskOverdue(t, todayISO));
    const dueToday = tasks.filter((t) => isTaskDueToday(t, todayISO));
    return { overdueTasks: overdue, todayTasks: dueToday };
  }, [tasks, todayISO]);

  return (
    <div>
      <PageHeader
        title="Today"
        description={`Focused execution plan for ${formattedDate}.`}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="indigo">
              <CalendarClock className="h-3 w-3" />
              {todayTasks.length} Due Today
            </Badge>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onOpenNewTask(todayISO)}
            >
              Add Task for Today
            </Button>
          </div>
        }
      />

      {overdueTasks.length > 0 && (
        <div className="mb-6">
          <div className="mb-2.5 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Overdue ({overdueTasks.length})
            </h3>
          </div>
          <TaskListView
            tasks={overdueTasks}
            onSelectTask={onSelectTask}
            onEditTask={onEditTask}
            onOpenNewTask={() => onOpenNewTask(todayISO)}
            showFilters={false}
          />
        </div>
      )}

      <div>
        <div className="mb-2.5 flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-indigo-500" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Scheduled Today ({todayTasks.length})
          </h3>
        </div>
        <TaskListView
          tasks={todayTasks}
          onSelectTask={onSelectTask}
          onEditTask={onEditTask}
          onOpenNewTask={() => onOpenNewTask(todayISO)}
          showFilters={false}
          emptyTitle="Nothing scheduled for today"
          emptyDescription="Add a task with today's date to focus your daily workflow."
        />
      </div>
    </div>
  );
}
