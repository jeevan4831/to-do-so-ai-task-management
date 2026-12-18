import { useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  Clock,
  ListChecks,
  Square,
  Trash2,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useTasks } from '@/contexts/TaskContext';
import { useToast } from '@/contexts/ToastContext';
import { validateGeneratedTasks } from '@/services/aiService';
import type { AIGeneratedTask, AIScheduleBlock, TaskPriority } from '@/types';

interface AITaskReviewListProps {
  summary: string;
  schedule: AIScheduleBlock[];
  initialTasks: AIGeneratedTask[];
  onSaved: () => void;
  onDiscard: () => void;
}

export function AITaskReviewList({
  summary,
  schedule,
  initialTasks,
  onSaved,
  onDiscard,
}: AITaskReviewListProps) {
  const { categories, createTask } = useTasks();
  const { addToast } = useToast();

  const [drafts, setDrafts] = useState<AIGeneratedTask[]>(initialTasks);
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(
    () => new Set(initialTasks.map((_, i) => i))
  );
  const [categoryId, setCategoryId] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const toggleSelect = (idx: number) => {
    setSelectedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const updateDraft = (idx: number, patch: Partial<AIGeneratedTask>) => {
    setDrafts((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  const removeDraft = (idx: number) => {
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIndexes((prev) => {
      const next = new Set<number>();
      prev.forEach((v) => {
        if (v < idx) next.add(v);
        else if (v > idx) next.add(v - 1);
      });
      return next;
    });
  };

  const selectedTasks = drafts.filter((_, idx) => selectedIndexes.has(idx));

  const handleRequestSave = () => {
    if (selectedTasks.length === 0) {
      addToast({
        variant: 'warning',
        title: 'No tasks selected',
        description: 'Select at least one generated task to save.',
      });
      return;
    }

    const validation = validateGeneratedTasks(selectedTasks);
    if (!validation.valid) {
      addToast({
        variant: 'error',
        title: 'Task validation failed',
        description: validation.errors[0] ?? 'Check task titles and date ranges.',
      });
      return;
    }

    setSaveError(null);
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    const validation = validateGeneratedTasks(selectedTasks);
    if (!validation.valid) {
      setConfirmOpen(false);
      addToast({
        variant: 'error',
        title: 'Task validation failed',
        description: validation.errors[0],
      });
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);
      for (const task of validation.sanitized) {
        await createTask({
          title: task.title,
          description: task.description || null,
          priority: task.priority,
          status: 'todo',
          category_id: categoryId || null,
          tags: task.tags,
          start_date: task.suggested_start_date,
          due_date: task.suggested_due_date,
          subtasks: task.subtasks.map((s) => ({ title: s.title, is_completed: false })),
        });
      }
      setConfirmOpen(false);
      addToast({
        variant: 'success',
        title: `Saved ${validation.sanitized.length} AI tasks`,
        description: 'All confirmed tasks are now persisted in your workspace.',
      });
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error';
      setSaveError(msg);
      addToast({
        variant: 'error',
        title: 'Failed to save AI tasks',
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Plan Summary & Schedule */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>AI Execution Plan</CardTitle>
            <CardDescription>{summary}</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={onDiscard}>
            Discard Plan
          </Button>
        </CardHeader>

        {schedule.length > 0 && (
          <CardContent>
            <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Recommended Daily Schedule
            </h4>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {schedule.map((block, idx) => (
                <div
                  key={`${block.date}-${idx}`}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    <span className="tabular-nums">{block.date}</span>
                    <span>{block.time_block}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    {block.task_title}
                  </p>
                  {block.focus && (
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                      {block.focus}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Review & Edit Staged Tasks */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Review &amp; Confirm Generated Tasks</CardTitle>
            <CardDescription>
              Edit priorities, deadlines, or selections before saving to your database.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Assign category to saved tasks"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
            >
              <option value="">Assign Category: None</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  Category: {cat.name}
                </option>
              ))}
            </select>
            <Button
              variant="primary"
              size="sm"
              icon={<Check className="h-3.5 w-3.5" />}
              onClick={handleRequestSave}
            >
              Save Selected ({selectedTasks.length})
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {drafts.map((task, idx) => {
            const isSelected = selectedIndexes.has(idx);
            return (
              <div
                key={idx}
                className={`rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-indigo-200 bg-white dark:border-indigo-900/60 dark:bg-zinc-950'
                    : 'border-slate-200/70 bg-slate-50/50 opacity-60 dark:border-zinc-800 dark:bg-zinc-900/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleSelect(idx)}
                    aria-label={`Toggle selection for ${task.title}`}
                    className="mt-1 text-indigo-600 dark:text-indigo-400 cursor-pointer"
                  >
                    {isSelected ? (
                      <CheckSquare className="h-4 w-4" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={task.title}
                        onChange={(e) => updateDraft(idx, { title: e.target.value })}
                        className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-900 focus:border-slate-200 focus:bg-white focus:outline-none dark:text-zinc-100 dark:focus:border-zinc-800 dark:focus:bg-zinc-900"
                      />
                      <button
                        type="button"
                        onClick={() => removeDraft(idx)}
                        aria-label="Remove generated task"
                        className="rounded p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {task.description && (
                      <p className="px-1.5 text-xs text-slate-600 dark:text-zinc-400">
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 px-1.5">
                      <select
                        value={task.priority}
                        onChange={(e) =>
                          updateDraft(idx, {
                            priority: e.target.value as TaskPriority,
                          })
                        }
                        className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        <option value="low">Priority: Low</option>
                        <option value="medium">Priority: Medium</option>
                        <option value="high">Priority: High</option>
                        <option value="urgent">Priority: Urgent</option>
                      </select>

                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Start:</span>
                        <input
                          type="date"
                          value={task.suggested_start_date ?? ''}
                          onChange={(e) =>
                            updateDraft(idx, {
                              suggested_start_date: e.target.value || null,
                            })
                          }
                          className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                        />
                      </label>

                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                        <span>Due:</span>
                        <input
                          type="date"
                          value={task.suggested_due_date ?? ''}
                          onChange={(e) =>
                            updateDraft(idx, {
                              suggested_due_date: e.target.value || null,
                            })
                          }
                          className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                        />
                      </label>

                      {task.estimated_minutes && (
                        <Badge variant="neutral">
                          <Clock className="h-3 w-3" />
                          {task.estimated_minutes} min
                        </Badge>
                      )}
                    </div>

                    {task.subtasks.length > 0 && (
                      <div className="px-1.5 pt-1">
                        <p className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                          <ListChecks className="h-3.5 w-3.5" />
                          Subtasks ({task.subtasks.length})
                        </p>
                        <ul className="space-y-0.5 pl-4 text-xs text-slate-600 list-disc dark:text-zinc-400">
                          {task.subtasks.map((sub, sIdx) => (
                            <li key={sIdx}>{sub.title}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm Saving AI-Generated Tasks"
        description={`You are about to add ${selectedTasks.length} validated task(s) to your workspace database.`}
        maxWidth="md"
      >
        <div className="space-y-4">
          {saveError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {saveError}
            </div>
          )}
          <ul className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
            {selectedTasks.map((task, idx) => (
              <li key={idx} className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-slate-800 dark:text-zinc-200">
                  {task.title}
                </span>
                <Badge variant="indigo">{task.priority}</Badge>
              </li>
            ))}
          </ul>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
            <Button variant="outline" size="md" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              loading={saving}
              onClick={() => void handleConfirmSave()}
            >
              Confirm &amp; Save Tasks
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
