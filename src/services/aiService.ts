import { Capacitor } from '@capacitor/core';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { getTodayISO } from '@/lib/utils';
import { apiRequest } from './apiClient';
import type {
  AIGeneratedTask,
  AIProductivityAnalysis,
  AITaskPlanResponse,
  Task,
  TaskPriority,
} from '@/types';

export type AIPlanningMode = 'tasks' | 'breakdown' | 'schedule';

export interface AIStatusResponse {
  configured: boolean;
  model: string;
}

const VALID_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function shouldUseSupabaseEdge(): boolean {
  const hasExplicitApiBase = Boolean(
    (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim()
  );
  if (!isSupabaseConfigured || !supabase || hasExplicitApiBase || typeof window === 'undefined') {
    return false;
  }
  const isLocalBrowser =
    !Capacitor.isNativePlatform() &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  return !isLocalBrowser;
}

async function invokeEdgeAI<T>(payload: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase.functions.invoke('ai-assistant', {
    body: payload,
  });
  if (error) {
    throw new Error(error.message || 'Supabase AI Edge Function error');
  }
  const typed = data as T & { error?: string };
  if (typed && typeof typed === 'object' && typed.error) {
    throw new Error(typed.error);
  }
  return data as T;
}

export function validateGeneratedTasks(tasks: AIGeneratedTask[]): {
  valid: boolean;
  errors: string[];
  sanitized: AIGeneratedTask[];
} {
  const errors: string[] = [];
  const sanitized: AIGeneratedTask[] = [];

  tasks.forEach((task, idx) => {
    const title = task.title?.trim() ?? '';
    if (!title) {
      errors.push(`Task #${idx + 1} is missing a title.`);
      return;
    }

    const priority: TaskPriority = VALID_PRIORITIES.includes(task.priority)
      ? task.priority
      : 'medium';

    const start =
      task.suggested_start_date && ISO_DATE_RE.test(task.suggested_start_date)
        ? task.suggested_start_date
        : null;
    const due =
      task.suggested_due_date && ISO_DATE_RE.test(task.suggested_due_date)
        ? task.suggested_due_date
        : null;

    if (start && due && due < start) {
      errors.push(`"${title}" has a deadline earlier than its start date.`);
      return;
    }

    sanitized.push({
      ...task,
      title,
      description: task.description?.trim() ?? '',
      priority,
      suggested_start_date: start,
      suggested_due_date: due,
      tags: Array.isArray(task.tags)
        ? task.tags.map((t) => t.trim()).filter(Boolean)
        : [],
      subtasks: Array.isArray(task.subtasks)
        ? task.subtasks.filter((s) => s.title?.trim())
        : [],
    });
  });

  return {
    valid: errors.length === 0 && sanitized.length > 0,
    errors,
    sanitized,
  };
}

export const aiService = {
  async getStatus(): Promise<AIStatusResponse> {
    if (shouldUseSupabaseEdge()) {
      return invokeEdgeAI<AIStatusResponse>({ action: 'status' });
    }
    try {
      return await apiRequest<AIStatusResponse>('/api/ai/status');
    } catch (err) {
      if (isSupabaseConfigured && supabase) {
        return invokeEdgeAI<AIStatusResponse>({ action: 'status' });
      }
      throw err;
    }
  },

  async generatePlan(
    prompt: string,
    mode: AIPlanningMode,
    existingTasks: Task[]
  ): Promise<AITaskPlanResponse> {
    const body = {
      prompt,
      mode,
      currentDate: getTodayISO(),
      existingTasks: existingTasks
        .filter((t) => t.status !== 'completed')
        .slice(0, 20)
        .map((t) => ({
          title: t.title,
          priority: t.priority,
          status: t.status,
          due_date: t.due_date,
        })),
    };

    if (shouldUseSupabaseEdge()) {
      return invokeEdgeAI<AITaskPlanResponse>({ action: 'plan', ...body });
    }

    try {
      return await apiRequest<AITaskPlanResponse>('/api/ai/plan', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (isSupabaseConfigured && supabase) {
        return invokeEdgeAI<AITaskPlanResponse>({ action: 'plan', ...body });
      }
      throw err;
    }
  },

  async analyzeProductivity(tasks: Task[]): Promise<AIProductivityAnalysis> {
    const body = {
      currentDate: getTodayISO(),
      tasks: tasks.slice(0, 50).map((t) => ({
        title: t.title,
        priority: t.priority,
        status: t.status,
        due_date: t.due_date,
        category: t.category?.name ?? null,
        subtask_count: t.subtasks?.length ?? 0,
        completed_subtasks:
          t.subtasks?.filter((s) => s.is_completed).length ?? 0,
      })),
    };

    if (shouldUseSupabaseEdge()) {
      return invokeEdgeAI<AIProductivityAnalysis>({ action: 'analyze', ...body });
    }

    try {
      return await apiRequest<AIProductivityAnalysis>('/api/ai/analyze', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (isSupabaseConfigured && supabase) {
        return invokeEdgeAI<AIProductivityAnalysis>({ action: 'analyze', ...body });
      }
      throw err;
    }
  },
};
