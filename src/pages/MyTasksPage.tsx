import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { TaskListView } from '@/components/tasks/TaskListView';
import { useTasks } from '@/contexts/TaskContext';
import type { Task } from '@/types';

interface MyTasksPageProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  initialCategoryFilter: string;
  onSelectTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onOpenNewTask: () => void;
}

export function MyTasksPage({
  searchQuery,
  onSearchChange,
  initialCategoryFilter,
  onSelectTask,
  onEditTask,
  onOpenNewTask,
}: MyTasksPageProps) {
  const { tasks, backendMode } = useTasks();

  return (
    <div>
      <PageHeader
        title="My Tasks"
        description="Manage deliverables, subtasks, priorities, notes, and deadlines across your workspace."
        actions={
          <>
            <Badge variant={backendMode === 'supabase' ? 'emerald' : 'neutral'}>
              {backendMode === 'supabase' ? 'Supabase PostgreSQL' : 'Local API Database'}
            </Badge>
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

      <TaskListView
        key={initialCategoryFilter}
        tasks={tasks}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        initialCategoryFilter={initialCategoryFilter}
        onSelectTask={onSelectTask}
        onEditTask={onEditTask}
        onOpenNewTask={onOpenNewTask}
        emptyTitle="No tasks found"
        emptyDescription="Create a task or adjust your search, status, priority, or category filters."
      />
    </div>
  );
}
