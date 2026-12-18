import { supabase } from '@/lib/supabase';
import type { ActivityLog, Subtask, Task, TaskPriority, TaskStatus } from '@/types';
import { apiRequest, resolveBackendMode } from './apiClient';

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  notes?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  category_id?: string | null;
  tags?: string[];
  start_date?: string | null;
  due_date?: string | null;
  subtasks?: Array<{ title: string; is_completed?: boolean }>;
}

export type UpdateTaskInput = Partial<Omit<CreateTaskInput, 'subtasks'>>;

async function logSupabaseActivity(
  userId: string,
  taskId: string | null,
  action: string,
  details: string
) {
  if (!supabase) return;
  await supabase.from('activity_logs').insert({
    user_id: userId,
    task_id: taskId,
    action,
    details,
  });
}

export const taskService = {
  async list(): Promise<Task[]> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, subtasks(*), category:categories(*)')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return ((data ?? []) as Task[]).map((t) => ({
        ...t,
        subtasks: [...(t.subtasks ?? [])].sort((a, b) => a.position - b.position),
      }));
    }

    return apiRequest<Task[]>('/api/tasks');
  },

  async listActivity(): Promise<ActivityLog[]> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return (data ?? []) as ActivityLog[];
    }

    return apiRequest<ActivityLog[]>('/api/tasks/activity');
  },

  async create(input: CreateTaskInput): Promise<Task> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const now = new Date().toISOString();
      const { data: created, error } = await supabase
        .from('tasks')
        .insert({
          user_id: userId,
          title: input.title.trim(),
          description: input.description?.trim() || null,
          notes: input.notes?.trim() || null,
          priority: input.priority,
          status: input.status,
          category_id: input.category_id || null,
          tags: input.tags ?? [],
          start_date: input.start_date || null,
          due_date: input.due_date || null,
          completed_at: input.status === 'completed' ? now : null,
        })
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      if (input.subtasks && input.subtasks.length > 0) {
        const rows = input.subtasks
          .filter((s) => s.title.trim())
          .map((s, idx) => ({
            task_id: created.id,
            user_id: userId,
            title: s.title.trim(),
            is_completed: Boolean(s.is_completed),
            position: idx,
          }));
        if (rows.length > 0) {
          const { error: subErr } = await supabase.from('subtasks').insert(rows);
          if (subErr) throw new Error(subErr.message);
        }
      }

      await logSupabaseActivity(
        userId,
        created.id,
        'task_created',
        `Created task "${created.title}"`
      );

      const { data: hydrated, error: fetchErr } = await supabase
        .from('tasks')
        .select('*, subtasks(*), category:categories(*)')
        .eq('id', created.id)
        .single();
      if (fetchErr) throw new Error(fetchErr.message);
      return hydrated as Task;
    }

    return apiRequest<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async update(id: string, input: UpdateTaskInput, existingStatus?: TaskStatus): Promise<Task> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const payload: Record<string, unknown> = {};
      if (input.title !== undefined) payload.title = input.title.trim();
      if (input.description !== undefined) payload.description = input.description?.trim() || null;
      if (input.notes !== undefined) payload.notes = input.notes?.trim() || null;
      if (input.priority !== undefined) payload.priority = input.priority;
      if (input.status !== undefined) {
        payload.status = input.status;
        if (input.status === 'completed' && existingStatus !== 'completed') {
          payload.completed_at = new Date().toISOString();
        } else if (input.status !== 'completed' && existingStatus === 'completed') {
          payload.completed_at = null;
        }
      }
      if (input.category_id !== undefined) payload.category_id = input.category_id || null;
      if (input.tags !== undefined) payload.tags = input.tags;
      if (input.start_date !== undefined) payload.start_date = input.start_date || null;
      if (input.due_date !== undefined) payload.due_date = input.due_date || null;

      const { data, error } = await supabase
        .from('tasks')
        .update(payload)
        .eq('id', id)
        .select('*, subtasks(*), category:categories(*)')
        .single();
      if (error) throw new Error(error.message);

      const action =
        input.status === 'completed' && existingStatus !== 'completed'
          ? 'task_completed'
          : input.status && input.status !== 'completed' && existingStatus === 'completed'
            ? 'task_reopened'
            : 'task_updated';

      await logSupabaseActivity(
        userId,
        id,
        action,
        `${action.replace('_', ' ')}: "${(data as Task).title}"`
      );

      return data as Task;
    }

    return apiRequest<Task>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async remove(id: string, title?: string): Promise<void> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) throw new Error(error.message);
      await logSupabaseActivity(
        userId,
        null,
        'task_deleted',
        `Deleted task "${title ?? id}"`
      );
      return;
    }

    await apiRequest<void>(`/api/tasks/${id}`, { method: 'DELETE' });
  },

  async addSubtask(taskId: string, title: string, position: number): Promise<Subtask> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const { data, error } = await supabase
        .from('subtasks')
        .insert({
          task_id: taskId,
          user_id: userId,
          title: title.trim(),
          is_completed: false,
          position,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Subtask;
    }

    return apiRequest<Subtask>(`/api/tasks/${taskId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  async updateSubtask(
    subtaskId: string,
    updates: { title?: string; is_completed?: boolean }
  ): Promise<Subtask> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('subtasks')
        .update(updates)
        .eq('id', subtaskId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Subtask;
    }

    return apiRequest<Subtask>(`/api/tasks/subtasks/${subtaskId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  async removeSubtask(subtaskId: string): Promise<void> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('subtasks').delete().eq('id', subtaskId);
      if (error) throw new Error(error.message);
      return;
    }

    await apiRequest<void>(`/api/tasks/subtasks/${subtaskId}`, {
      method: 'DELETE',
    });
  },
};
