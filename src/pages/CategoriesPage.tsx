import { useState, type FormEvent } from 'react';
import { ArrowRight, Edit3, FolderKanban, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { useTasks } from '@/contexts/TaskContext';
import { useToast } from '@/contexts/ToastContext';
import type { Category } from '@/types';

const COLOR_SWATCHES = [
  '#4f46e5',
  '#2563eb',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#64748b',
];

interface CategoriesPageProps {
  onOpenCategoryTasks: (categoryId: string) => void;
}

export function CategoriesPage({ onOpenCategoryTasks }: CategoriesPageProps) {
  const { categories, tasks, createCategory, updateCategory, deleteCategory } =
    useTasks();
  const { addToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setColor(COLOR_SWATCHES[0]);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setColor(cat.color);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      addToast({
        variant: 'warning',
        title: 'Category name required',
        description: 'Enter a name for the category.',
      });
      return;
    }

    try {
      setSaving(true);
      if (editing) {
        await updateCategory(editing.id, { name: name.trim(), color });
      } else {
        await createCategory({ name: name.trim(), color });
      }
      setModalOpen(false);
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Category operation failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Group tasks across projects, departments, academic courses, or personal goals."
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={openCreate}
          >
            New Category
          </Button>
        }
      />

      {categories.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No categories created yet"
              description="Create color-coded categories to organize your workload and filter tasks cleanly."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={openCreate}
                >
                  Create First Category
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const catTasks = tasks.filter((t) => t.category_id === cat.id);
            const completed = catTasks.filter((t) => t.status === 'completed').length;

            return (
              <Card key={cat.id} className="group flex flex-col justify-between">
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        {cat.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        aria-label={`Edit ${cat.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCategory(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                    <span className="tabular-nums">
                      {catTasks.length} {catTasks.length === 1 ? 'task' : 'tasks'}
                    </span>
                    <span className="tabular-nums">{completed} completed</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenCategoryTasks(cat.id)}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 cursor-pointer"
                  >
                    View tasks
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Create Category'}
        description="Choose a descriptive label and color marker."
        maxWidth="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="category-name"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              Category Name
            </label>
            <input
              id="category-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Engineering, Academics, Operations"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Color Marker
            </span>
            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                    color === swatch
                      ? 'scale-110 border-slate-900 dark:border-white'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-zinc-800">
            <Button variant="outline" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={saving}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
