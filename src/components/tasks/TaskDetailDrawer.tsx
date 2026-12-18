import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useTasks } from '@/contexts/TaskContext';
import { useToast } from '@/contexts/ToastContext';
import { isTaskOverdue, PRIORITY_CONFIG, STATUS_CONFIG } from './taskHelpers';
import type { Task, TaskPriority, TaskStatus } from '@/types';

interface TaskDetailDrawerProps {
  task: Task | null;
  onClose: () => void;
  onEdit: (task: Task) => void;
}

export function TaskDetailDrawer({ task, onClose, onEdit }: TaskDetailDrawerProps) {
  const {
    categories,
    updateTask,
    deleteTask,
    toggleTaskCompletion,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
  } = useTasks();
  const { addToast } = useToast();

  const [notesDraft, setNotesDraft] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setNotesDraft(task?.notes ?? '');
    setNewSubtaskTitle('');
    setConfirmDelete(false);
  }, [task?.id, task?.notes]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const subtasks = task.subtasks ?? [];
  const completedSubtasks = subtasks.filter((s) => s.is_completed).length;
  const overdue = isTaskOverdue(task);

  const handleSaveNotes = async () => {
    try {
      setSavingNotes(true);
      await updateTask(task.id, { notes: notesDraft.trim() || null });
      addToast({
        variant: 'success',
        title: 'Notes saved',
        description: 'Task workspace notes updated.',
      });
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Could not save notes',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAddSubtask = async () => {
    if (!newSubtaskTitle.trim()) return;
    try {
      await addSubtask(task.id, newSubtaskTitle.trim());
      setNewSubtaskTitle('');
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Failed to add subtask',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const handleDelete = async () => {
    await deleteTask(task);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px] dark:bg-black/60"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Button
              variant={task.status === 'completed' ? 'secondary' : 'outline'}
              size="sm"
              icon={
                task.status === 'completed' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Circle className="h-3.5 w-3.5" />
                )
              }
              onClick={() => void toggleTaskCompletion(task)}
            >
              {task.status === 'completed' ? 'Completed (Reopen)' : 'Mark Complete'}
            </Button>
            {overdue && (
              <Badge variant="rose">
                <AlertTriangle className="h-3 w-3" />
                Overdue
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              icon={<Edit3 className="h-3.5 w-3.5" />}
              onClick={() => onEdit(task)}
            >
              Edit
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail panel"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <div>
            <h2
              className={`text-lg font-semibold tracking-tight ${
                task.status === 'completed'
                  ? 'line-through text-slate-400 dark:text-zinc-500'
                  : 'text-slate-900 dark:text-zinc-100'
              }`}
            >
              {task.title}
            </h2>
            {task.description && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                {task.description}
              </p>
            )}
          </div>

          {/* Inline Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Status
              </label>
              <select
                value={task.status}
                onChange={(e) =>
                  void updateTask(task.id, { status: e.target.value as TaskStatus })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {(['todo', 'in_progress', 'completed'] as const).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_CONFIG[s].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Priority
              </label>
              <select
                value={task.priority}
                onChange={(e) =>
                  void updateTask(task.id, { priority: e.target.value as TaskPriority })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {(['low', 'medium', 'high', 'urgent'] as const).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_CONFIG[p].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Category
              </label>
              <select
                value={task.category_id ?? ''}
                onChange={(e) =>
                  void updateTask(task.id, { category_id: e.target.value || null })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Deadline
              </label>
              <input
                type="date"
                value={task.due_date ?? ''}
                onChange={(e) =>
                  void updateTask(task.id, { due_date: e.target.value || null })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              />
            </div>

            <div className="col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Start Date
              </label>
              <input
                type="date"
                value={task.start_date ?? ''}
                onChange={(e) =>
                  void updateTask(task.id, { start_date: e.target.value || null })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              />
            </div>
          </div>

          {/* Tags */}
          {task.tags.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Tags
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {task.tags.map((tag) => (
                  <Badge key={tag} variant="neutral">
                    #{tag}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Subtasks */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Subtasks
              </h4>
              {subtasks.length > 0 && (
                <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-zinc-400">
                  {completedSubtasks}/{subtasks.length} completed
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{
                    width: `${Math.round((completedSubtasks / subtasks.length) * 100)}%`,
                  }}
                />
              </div>
            )}

            <div className="space-y-1.5">
              {subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="group flex items-center justify-between rounded-lg border border-slate-200/80 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <button
                    type="button"
                    onClick={() => void toggleSubtask(sub)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    {sub.is_completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-slate-300 dark:text-zinc-600" />
                    )}
                    <span
                      className={`truncate text-xs ${
                        sub.is_completed
                          ? 'line-through text-slate-400 dark:text-zinc-500'
                          : 'text-slate-700 dark:text-zinc-200'
                      }`}
                    >
                      {sub.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSubtask(sub.id, task.id)}
                    aria-label="Delete subtask"
                    className="ml-2 rounded p-1 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddSubtask();
                  }
                }}
                placeholder="Add a subtask..."
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <Button
                variant="outline"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => void handleAddSubtask()}
              >
                Add
              </Button>
            </div>
          </div>

          {/* Workspace Notes */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Notes
              </h4>
              <Button
                variant="secondary"
                size="sm"
                loading={savingNotes}
                onClick={() => void handleSaveNotes()}
              >
                Save Notes
              </Button>
            </div>
            <textarea
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Capture research, meeting minutes, or step-by-step notes..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
          </div>
        </div>

        {/* Footer Delete Zone */}
        <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3.5 dark:border-zinc-800">
          {confirmDelete ? (
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                Delete this task permanently?
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void handleDelete()}
                >
                  Confirm Delete
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => setConfirmDelete(true)}
            >
              Delete Task
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}
