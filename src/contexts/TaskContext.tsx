import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '@/lib/supabase';
import type { ActivityLog, Category, Subtask, Task } from '@/types';
import {
  taskService,
  type CreateTaskInput,
  type UpdateTaskInput,
} from '@/services/taskService';
import { categoryService, type CategoryInput } from '@/services/categoryService';
import { resolveBackendMode, type BackendMode } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

interface TaskContextValue {
  tasks: Task[];
  categories: Category[];
  activityLogs: ActivityLog[];
  loading: boolean;
  backendMode: BackendMode;
  refreshAll: () => Promise<void>;
  createTask: (input: CreateTaskInput) => Promise<Task>;
  updateTask: (id: string, input: UpdateTaskInput) => Promise<Task>;
  deleteTask: (task: Task) => Promise<void>;
  toggleTaskCompletion: (task: Task) => Promise<void>;
  addSubtask: (taskId: string, title: string) => Promise<Subtask>;
  toggleSubtask: (subtask: Subtask) => Promise<void>;
  deleteSubtask: (subtaskId: string, taskId: string) => Promise<void>;
  createCategory: (input: CategoryInput) => Promise<Category>;
  updateCategory: (id: string, input: Partial<CategoryInput>) => Promise<Category>;
  deleteCategory: (category: Category) => Promise<void>;
}

const TaskContext = createContext<TaskContextValue | undefined>(undefined);

export function TaskProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendMode, setBackendMode] = useState<BackendMode>('local-api');

  const refreshAll = useCallback(async () => {
    if (!user) {
      setTasks([]);
      setCategories([]);
      setActivityLogs([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [{ mode }, taskList, categoryList, logs] = await Promise.all([
        resolveBackendMode(),
        taskService.list(),
        categoryService.list(),
        taskService.listActivity(),
      ]);
      setBackendMode(mode);
      setTasks(taskList);
      setCategories(categoryList);
      setActivityLogs(logs);
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Failed to load workspace data',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setLoading(false);
    }
  }, [user, addToast]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const silentSyncTimer = useRef<number | null>(null);

  const silentRefresh = useCallback(async () => {
    if (!user) return;
    try {
      const [taskList, categoryList, logs] = await Promise.all([
        taskService.list(),
        categoryService.list(),
        taskService.listActivity(),
      ]);
      setTasks(taskList);
      setCategories(categoryList);
      setActivityLogs(logs);
    } catch {
      // keep silent during background realtime sync
    }
  }, [user]);

  // Real-time sync across PC & Android via Supabase Realtime + foreground resume
  useEffect(() => {
    if (!user) return;

    const scheduleRefresh = () => {
      if (silentSyncTimer.current) {
        window.clearTimeout(silentSyncTimer.current);
      }
      silentSyncTimer.current = window.setTimeout(() => {
        void silentRefresh();
      }, 250);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void silentRefresh();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    if (backendMode === 'supabase' && supabase) {
      channel = supabase
        .channel(`smarttask-sync-${user.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'tasks', filter: `user_id=eq.${user.id}` },
          scheduleRefresh
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'subtasks', filter: `user_id=eq.${user.id}` },
          scheduleRefresh
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'categories', filter: `user_id=eq.${user.id}` },
          scheduleRefresh
        )
        .subscribe();
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (silentSyncTimer.current) {
        window.clearTimeout(silentSyncTimer.current);
      }
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user, backendMode, silentRefresh]);

  const refreshLogs = useCallback(async () => {
    try {
      const logs = await taskService.listActivity();
      setActivityLogs(logs);
    } catch {
      // non-blocking
    }
  }, []);

  const createTask = useCallback(
    async (input: CreateTaskInput) => {
      const created = await taskService.create(input);
      setTasks((prev) => [created, ...prev]);
      void refreshLogs();
      addToast({
        variant: 'success',
        title: 'Task created',
        description: `"${created.title}" added to your workspace.`,
      });
      return created;
    },
    [addToast, refreshLogs]
  );

  const updateTask = useCallback(
    async (id: string, input: UpdateTaskInput) => {
      const current = tasks.find((t) => t.id === id);
      const updated = await taskService.update(id, input, current?.status);
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      void refreshLogs();
      return updated;
    },
    [tasks, refreshLogs]
  );

  const deleteTask = useCallback(
    async (task: Task) => {
      await taskService.remove(task.id, task.title);
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      void refreshLogs();
      addToast({
        variant: 'info',
        title: 'Task deleted',
        description: `"${task.title}" was removed.`,
      });
    },
    [addToast, refreshLogs]
  );

  const toggleTaskCompletion = useCallback(
    async (task: Task) => {
      const nextStatus = task.status === 'completed' ? 'todo' : 'completed';
      const updated = await updateTask(task.id, { status: nextStatus });
      addToast({
        variant: nextStatus === 'completed' ? 'success' : 'info',
        title: nextStatus === 'completed' ? 'Task completed' : 'Task reopened',
        description: `"${updated.title}" marked as ${
          nextStatus === 'completed' ? 'Completed' : 'To Do'
        }.`,
      });
    },
    [updateTask, addToast]
  );

  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      const parent = tasks.find((t) => t.id === taskId);
      const position = parent?.subtasks?.length ?? 0;
      const created = await taskService.addSubtask(taskId, title, position);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, subtasks: [...(t.subtasks ?? []), created] }
            : t
        )
      );
      return created;
    },
    [tasks]
  );

  const toggleSubtask = useCallback(async (subtask: Subtask) => {
    const updated = await taskService.updateSubtask(subtask.id, {
      is_completed: !subtask.is_completed,
    });
    setTasks((prev) =>
      prev.map((t) =>
        t.id === subtask.task_id
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).map((s) =>
                s.id === subtask.id ? updated : s
              ),
            }
          : t
      )
    );
  }, []);

  const deleteSubtask = useCallback(async (subtaskId: string, taskId: string) => {
    await taskService.removeSubtask(subtaskId);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).filter((s) => s.id !== subtaskId),
            }
          : t
      )
    );
  }, []);

  const createCategory = useCallback(
    async (input: CategoryInput) => {
      const created = await categoryService.create(input);
      setCategories((prev) => [...prev, created]);
      void refreshLogs();
      addToast({
        variant: 'success',
        title: 'Category created',
        description: `"${created.name}" is ready for organizing tasks.`,
      });
      return created;
    },
    [addToast, refreshLogs]
  );

  const updateCategory = useCallback(
    async (id: string, input: Partial<CategoryInput>) => {
      const updated = await categoryService.update(id, input);
      setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setTasks((prev) =>
        prev.map((t) => (t.category_id === id ? { ...t, category: updated } : t))
      );
      void refreshLogs();
      addToast({
        variant: 'success',
        title: 'Category updated',
        description: `"${updated.name}" saved.`,
      });
      return updated;
    },
    [addToast, refreshLogs]
  );

  const deleteCategory = useCallback(
    async (category: Category) => {
      await categoryService.remove(category.id);
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
      setTasks((prev) =>
        prev.map((t) =>
          t.category_id === category.id ? { ...t, category_id: null, category: null } : t
        )
      );
      void refreshLogs();
      addToast({
        variant: 'info',
        title: 'Category deleted',
        description: `"${category.name}" removed; tasks remain intact.`,
      });
    },
    [addToast, refreshLogs]
  );

  return (
    <TaskContext.Provider
      value={{
        tasks,
        categories,
        activityLogs,
        loading,
        backendMode,
        refreshAll,
        createTask,
        updateTask,
        deleteTask,
        toggleTaskCompletion,
        addSubtask,
        toggleSubtask,
        deleteSubtask,
        createCategory,
        updateCategory,
        deleteCategory,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
}

export function useTasks() {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error('useTasks must be used within TaskProvider');
  return ctx;
}
