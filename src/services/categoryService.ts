import { supabase } from '@/lib/supabase';
import type { Category } from '@/types';
import { apiRequest, resolveBackendMode } from './apiClient';

export interface CategoryInput {
  name: string;
  color: string;
  icon?: string | null;
}

export const categoryService = {
  async list(): Promise<Category[]> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Category[];
    }

    return apiRequest<Category[]>('/api/categories');
  },

  async create(input: CategoryInput): Promise<Category> {
    const { mode, userId } = await resolveBackendMode();
    if (mode === 'supabase' && supabase && userId) {
      const { data, error } = await supabase
        .from('categories')
        .insert({
          user_id: userId,
          name: input.name.trim(),
          color: input.color,
          icon: input.icon ?? null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Category;
    }

    return apiRequest<Category>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async update(id: string, input: Partial<CategoryInput>): Promise<Category> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('categories')
        .update({
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
        })
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Category;
    }

    return apiRequest<Category>(`/api/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async remove(id: string): Promise<void> {
    const { mode } = await resolveBackendMode();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }

    await apiRequest<void>(`/api/categories/${id}`, { method: 'DELETE' });
  },
};
