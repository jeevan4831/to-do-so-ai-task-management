import { Capacitor } from '@capacitor/core';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type BackendMode = 'supabase' | 'local-api';
export const LOCAL_AUTH_TOKEN_KEY = 'smarttask_auth_token';

export async function getActiveUserId(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

export async function resolveBackendMode(): Promise<{
  mode: BackendMode;
  userId: string | null;
}> {
  const userId = await getActiveUserId();
  if (userId) {
    return { mode: 'supabase', userId };
  }
  return { mode: 'local-api', userId: null };
}

export function getLocalAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(LOCAL_AUTH_TOKEN_KEY);
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;

  const configuredBase = (
    import.meta.env?.VITE_API_BASE_URL as string | undefined
  )
    ?.trim()
    .replace(/\/+$/, '');

  if (configuredBase) {
    return `${configuredBase}${path.startsWith('/') ? path : `/${path}`}`;
  }

  // On native Android WebView without an explicit remote URL, point to the host machine via Android Emulator loopback
  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    return `http://10.0.2.2:3001${path.startsWith('/') ? path : `/${path}`}`;
  }

  return path;
}

export async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const token = getLocalAuthToken();
  const targetUrl = resolveApiUrl(url);
  const response = await fetch(targetUrl, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
