import { useMemo } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { DashboardKpis, type DashboardStats } from '@/components/dashboard/DashboardKpis';
import { WeeklyProductivityChart } from '@/components/dashboard/WeeklyProductivityChart';
import { RecentActivityCard } from '@/components/dashboard/RecentActivityCard';
import { SchedulePanels } from '@/components/dashboard/SchedulePanels';
import { isTaskDueToday, isTaskOverdue } from '@/components/tasks/taskHelpers';
import { useTasks } from '@/contexts/TaskContext';
import { getTodayISO } from '@/lib/utils';
import type { NavSection, Task } from '@/types';

interface DashboardPageProps {
  onOpenNewTask: () => void;
  onNavigate: (section: NavSection) => void;
  onSelectTask: (task: Task) => void;
}

export function DashboardPage({
  onOpenNewTask,
  onNavigate,
  onSelectTask,
}: DashboardPageProps) {
  const { tasks, activityLogs, loading } = useTasks();
  const todayISO = getTodayISO();

  const { stats, todayTasks, upcomingDeadlines } = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const pending = tasks.filter((t) => t.status === 'todo').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    const overdue = tasks.filter((t) => isTaskOverdue(t, todayISO)).length;
    const todayQueue = tasks.filter((t) => isTaskDueToday(t, todayISO));
    const upcoming = tasks
      .filter((t) => t.status !== 'completed' && t.due_date && t.due_date > todayISO)
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    const computedStats: DashboardStats = {
      total,
      completed,
      pending,
      inProgress,
      overdue,
      todayCount: todayQueue.length,
      completionPct,
    };

    return {
      stats: computedStats,
      todayTasks: todayQueue,
      upcomingDeadlines: upcoming,
    };
  }, [tasks, todayISO]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Dashboard"
        description="Real-time overview of workload, completion velocity, upcoming deadlines, and recent activity."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => onNavigate('ai-assistant')}
            >
              Plan with AI
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={onOpenNewTask}
            >
              New Task
            </Button>
          </>
        }
      />

      <DashboardKpis stats={stats} loading={loading} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <WeeklyProductivityChart
          tasks={tasks}
          completionPct={stats.completionPct}
          loading={loading}
          onOpenNewTask={onOpenNewTask}
        />
        <RecentActivityCard logs={activityLogs} loading={loading} />
      </div>

      <SchedulePanels
        todayTasks={todayTasks}
        upcomingDeadlines={upcomingDeadlines}
        onSelectTask={onSelectTask}
        onNavigate={onNavigate}
      />
    </div>
  );
}
