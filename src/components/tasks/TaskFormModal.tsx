import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, FileText, Flag, FolderKanban, Plus, Tag, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useTasks } from '@/contexts/TaskContext';
import { useToast } from '@/contexts/ToastContext';
import type { Task, TaskPriority, TaskStatus } from '@/types';

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  editingTask?: Task | null;
  defaultDueDate?: string | null;
  defaultCategoryId?: string | null;
}

export function TaskFormModal({
  open,
  onClose,
  editingTask = null,
  defaultDueDate = null,
  defaultCategoryId = null,
}: TaskFormModalProps) {
  const { categories, createTask, updateTask, createCategory } = useTasks();
  const { addToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [categoryId, setCategoryId] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [subtasksDraft, setSubtasksDraft] = useState<string[]>([]);
  const [subtaskInput, setSubtaskInput] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setNotes(editingTask.notes ?? '');
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setCategoryId(editingTask.category_id ?? '');
      setStartDate(editingTask.start_date ?? '');
      setDueDate(editingTask.due_date ?? '');
      setTags(editingTask.tags ?? []);
    } else {
      setTitle('');
      setDescription('');
      setNotes('');
      setPriority('medium');
      setStatus('todo');
      setCategoryId(defaultCategoryId ?? '');
      setStartDate('');
      setDueDate(defaultDueDate ?? '');
      setTags([]);
      setSubtasksDraft([]);
    }
    setTagDraft('');
    setSubtaskInput('');
    setNewCatName('');
    setShowNewCat(false);
  }, [open, editingTask, defaultDueDate, defaultCategoryId]);

  const addTag = () => {
    const cleaned = tagDraft.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (!tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagDraft('');
  };

  const addSubtaskDraft = () => {
    const cleaned = subtaskInput.trim();
    if (!cleaned) return;
    setSubtasksDraft((prev) => [...prev, cleaned]);
    setSubtaskInput('');
  };

  const handleQuickCreateCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const cat = await createCategory({ name: newCatName.trim(), color: '#4f46e5' });
      setCategoryId(cat.id);
      setNewCatName('');
      setShowNewCat(false);
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Could not create category',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      addToast({
        variant: 'warning',
        title: 'Task title required',
        description: 'Enter a concise title for the task.',
      });
      return;
    }

    if (startDate && dueDate && dueDate < startDate) {
      addToast({
        variant: 'warning',
        title: 'Invalid date range',
        description: 'Deadline cannot be earlier than the start date.',
      });
      return;
    }

    try {
      setSubmitting(true);
      if (editingTask) {
        await updateTask(editingTask.id, {
          title: title.trim(),
          description: description.trim() || null,
          notes: notes.trim() || null,
          priority,
          status,
          category_id: categoryId || null,
          tags,
          start_date: startDate || null,
          due_date: dueDate || null,
        });
        addToast({
          variant: 'success',
          title: 'Task updated',
          description: `Changes to "${title.trim()}" saved.`,
        });
      } else {
        await createTask({
          title: title.trim(),
          description: description.trim() || null,
          notes: notes.trim() || null,
          priority,
          status,
          category_id: categoryId || null,
          tags,
          start_date: startDate || null,
          due_date: dueDate || null,
          subtasks: subtasksDraft.map((t) => ({ title: t, is_completed: false })),
        });
      }
      onClose();
    } catch (err) {
      addToast({
        variant: 'error',
        title: editingTask ? 'Failed to update task' : 'Failed to create task',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit Task' : 'Create New Task'}
      description={
        editingTask
          ? 'Update task metadata, schedule, notes, and categorization.'
          : 'Define scope, schedule, priority, tags, and optional subtasks.'
      }
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="task-form-title"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
          >
            Task Title <span className="text-rose-500">*</span>
          </label>
          <input
            id="task-form-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Finalize Q4 product roadmap presentation"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="task-form-priority"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              <Flag className="h-3.5 w-3.5 text-slate-400" />
              Priority
            </label>
            <select
              id="task-form-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="task-form-status"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              Status
            </label>
            <select
              id="task-form-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="task-form-category"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                Category
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat((prev) => !prev)}
                className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
              >
                {showNewCat ? 'Cancel' : '+ New'}
              </button>
            </div>
            {showNewCat ? (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category name"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleQuickCreateCategory()}
                >
                  Add
                </Button>
              </div>
            ) : (
              <select
                id="task-form-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-form-start"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Start Date
            </label>
            <input
              id="task-form-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
          </div>

          <div>
            <label
              htmlFor="task-form-due"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Deadline
            </label>
            <input
              id="task-form-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="task-form-description"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
          >
            Description
          </label>
          <textarea
            id="task-form-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summary of deliverables and context..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        <div>
          <label
            htmlFor="task-form-notes"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
          >
            <FileText className="h-3.5 w-3.5 text-slate-400" />
            Workspace Notes
          </label>
          <textarea
            id="task-form-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reference links, meeting notes, or implementation details..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        {/* Tags Editor */}
        <div>
          <label
            htmlFor="task-form-tags"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
          >
            <Tag className="h-3.5 w-3.5 text-slate-400" />
            Tags
          </label>
          <div className="flex gap-2">
            <input
              id="task-form-tags"
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addTag();
                }
              }}
              placeholder="Type a tag and press Enter"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <Button variant="outline" size="sm" onClick={addTag}>
              Add Tag
            </Button>
          </div>
          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    className="ml-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label={`Remove tag ${tag}`}
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Subtasks Builder for New Tasks */}
        {!editingTask && (
          <div>
            <label
              htmlFor="task-form-subtasks"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              Subtasks
            </label>
            <div className="flex gap-2">
              <input
                id="task-form-subtasks"
                type="text"
                value={subtaskInput}
                onChange={(e) => setSubtaskInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtaskDraft();
                  }
                }}
                placeholder="Add a subtask step and press Enter"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              <Button
                variant="outline"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={addSubtaskDraft}
              >
                Add
              </Button>
            </div>
            {subtasksDraft.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {subtasksDraft.map((sub, idx) => (
                  <li
                    key={`${sub}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <span className="truncate text-slate-700 dark:text-zinc-300">{sub}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSubtasksDraft((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove subtask"
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-zinc-800">
          <Button variant="outline" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" loading={submitting}>
            {editingTask ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
