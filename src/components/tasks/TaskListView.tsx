import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Circle,
  Edit3,
  ListChecks,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { TaskRowSkeleton } from '@/components/ui/Skeleton';
import { useTasks } from '@/contexts/TaskContext';
import {
  formatShortDate,
  isTaskOverdue,
  PRIORITY_CONFIG,
  sortTasks,
  STATUS_CONFIG,
  type SortDirection,
  type TaskSortField,
} from './taskHelpers';
import type { Task, TaskPriority, TaskStatus } from '@/types';

interface TaskListViewProps {
  tasks: Task[];
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  initialCategoryFilter?: string;
  onSelectTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onOpenNewTask: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  showFilters?: boolean;
}

export function TaskListView({
  tasks,
  searchQuery = '',
  onSearchChange,
  initialCategoryFilter = 'all',
  onSelectTask,
  onEditTask,
  onOpenNewTask,
  emptyTitle = 'No matching tasks',
  emptyDescription = 'Create a new task or adjust your active filters.',
  showFilters = true,
}: TaskListViewProps) {
  const { categories, loading, toggleTaskCompletion, deleteTask } = useTasks();

  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter);
  const [sortField, setSortField] = useState<TaskSortField>('created_at');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all') {
        if (categoryFilter === 'uncategorized' && task.category_id !== null) return false;
        if (categoryFilter !== 'uncategorized' && task.category_id !== categoryFilter) {
          return false;
        }
      }
      if (query) {
        const hay = [
          task.title,
          task.description ?? '',
          task.notes ?? '',
          task.category?.name ?? '',
          ...task.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    return sortTasks(filtered, sortField, sortDirection);
  }, [
    tasks,
    searchQuery,
    statusFilter,
    priorityFilter,
    categoryFilter,
    sortField,
    sortDirection,
  ]);

  return (
    <Card>
      {showFilters && (
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Status Segmented Tabs */}
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'todo', label: 'To Do' },
                  { key: 'in_progress', label: 'In Progress' },
                  { key: 'completed', label: 'Completed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    statusFilter === tab.key
                      ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Secondary Filters & Sort */}
            <div className="flex flex-wrap items-center gap-2">
              {onSearchChange && (
                <div className="relative md:hidden">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search..."
                    className="h-8 w-40 rounded-lg border border-slate-200 bg-white pr-2 pl-7 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
              )}

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
              >
                <option value="all">All Priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
              >
                <option value="all">All Categories</option>
                <option value="uncategorized">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1">
                <select
                  aria-label="Sort tasks"
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as TaskSortField)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <option value="created_at">Sort: Created</option>
                  <option value="due_date">Sort: Deadline</option>
                  <option value="priority">Sort: Priority</option>
                  <option value="title">Sort: Title</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
                  }
                  title={`Sort direction: ${sortDirection === 'asc' ? 'Ascending' : 'Descending'}`}
                  aria-label="Toggle sort direction"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <ArrowDownUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div>
          <TaskRowSkeleton />
          <TaskRowSkeleton />
          <TaskRowSkeleton />
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" />}
            title={emptyTitle}
            description={emptyDescription}
            action={
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={onOpenNewTask}
              >
                New Task
              </Button>
            }
          />
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
          {filteredTasks.map((task) => {
            const pCfg = PRIORITY_CONFIG[task.priority];
            const sCfg = STATUS_CONFIG[task.status];
            const overdue = isTaskOverdue(task);
            const subtasks = task.subtasks ?? [];
            const subDone = subtasks.filter((s) => s.is_completed).length;

            return (
              <div
                key={task.id}
                className="group flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-zinc-800/40"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void toggleTaskCompletion(task)}
                    aria-label={
                      task.status === 'completed'
                        ? `Reopen ${task.title}`
                        : `Complete ${task.title}`
                    }
                    className="mt-0.5 shrink-0 text-slate-400 transition-colors hover:text-indigo-600 dark:text-zinc-500 dark:hover:text-indigo-400 cursor-pointer"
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
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`truncate text-sm font-medium ${
                          task.status === 'completed'
                            ? 'line-through text-slate-400 dark:text-zinc-500'
                            : 'text-slate-900 dark:text-zinc-100'
                        }`}
                      >
                        {task.title}
                      </span>
                      {overdue && (
                        <Badge variant="rose">
                          <AlertTriangle className="h-3 w-3" />
                          Overdue
                        </Badge>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      {task.category && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-zinc-300">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: task.category.color }}
                          />
                          {task.category.name}
                        </span>
                      )}

                      {(task.start_date || task.due_date) && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="h-3 w-3" />
                          {task.start_date ? `${formatShortDate(task.start_date)} → ` : 'Due '}
                          {formatShortDate(task.due_date)}
                        </span>
                      )}

                      {subtasks.length > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <ListChecks className="h-3 w-3" />
                          {subDone}/{subtasks.length}
                        </span>
                      )}

                      {task.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="text-slate-400 dark:text-zinc-500">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </button>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-2 pl-7 sm:justify-end sm:pl-0">
                  <div className="flex items-center gap-1.5">
                    <Badge variant={pCfg.badgeVariant}>
                      <span className={`h-1.5 w-1.5 rounded-full ${pCfg.dotClass}`} />
                      {pCfg.label}
                    </Badge>
                    <Badge variant={sCfg.badgeVariant}>{sCfg.label}</Badge>
                  </div>

                  <div className="flex items-center gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Edit ${task.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteTask(task)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
