import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { apiRequest, LOCAL_AUTH_TOKEN_KEY } from '@/services/apiClient';
import { useToast } from '@/contexts/ToastContext';
import type { Profile } from '@/types';

export interface AuthUser {
  id: string;
  email: string;
}

export type AuthProviderMode = 'supabase' | 'local-auth';

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  authMode: AuthProviderMode;
  recoveryMode: boolean;
  clearRecoveryMode: () => void;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ message: string; canResetInline: boolean }>;
  updatePassword: (newPassword: string, emailForLocalReset?: string) => Promise<void>;
  updateProfile: (fullName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { addToast } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const authMode: AuthProviderMode = isSupabaseConfigured ? 'supabase' : 'local-auth';

  const loadSupabaseProfile = useCallback(async (userId: string, email: string) => {
    if (!supabase) return;
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (data) {
        setProfile(data as Profile);
        return;
      }
    } catch {
      // Fallback profile below if RLS/trigger row is still provisioning
    }

    setProfile({
      id: userId,
      email,
      full_name: null,
      avatar_url: null,
      daily_reminder_enabled: true,
      daily_reminder_time: '09:00',
      browser_notifications_enabled: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }, []);

  useEffect(() => {
    let active = true;

    async function initAuth() {
      try {
        if (isSupabaseConfigured && supabase) {
          const { data } = await supabase.auth.getSession();
          if (active && data.session?.user) {
            const u = data.session.user;
            setUser({ id: u.id, email: u.email ?? '' });
            await loadSupabaseProfile(u.id, u.email ?? '');
          }
        } else {
          const token = localStorage.getItem(LOCAL_AUTH_TOKEN_KEY);
          if (token) {
            try {
              const res = await apiRequest<{ user: AuthUser; profile: Profile }>(
                '/api/auth/session'
              );
              if (active) {
                setUser(res.user);
                setProfile(res.profile);
              }
            } catch {
              localStorage.removeItem(LOCAL_AUTH_TOKEN_KEY);
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void initAuth();

    if (isSupabaseConfigured && supabase) {
      const { data: listener } = supabase.auth.onAuthStateChange(
        (event, session) => {
          if (event === 'PASSWORD_RECOVERY') {
            setRecoveryMode(true);
          }
          if (session?.user) {
            setUser({ id: session.user.id, email: session.user.email ?? '' });
            void loadSupabaseProfile(session.user.id, session.user.email ?? '');
          } else {
            setUser(null);
            setProfile(null);
          }
        }
      );
      return () => {
        active = false;
        listener.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [loadSupabaseProfile]);

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() || null },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw new Error(error.message);

        if (data.session?.user) {
          setUser({ id: data.session.user.id, email: data.session.user.email ?? '' });
          await loadSupabaseProfile(
            data.session.user.id,
            data.session.user.email ?? ''
          );
          addToast({
            variant: 'success',
            title: 'Account created',
            description: 'Welcome to SmartTask.',
          });
        } else {
          addToast({
            variant: 'info',
            title: 'Verify your email',
            description: 'Check your inbox for a confirmation link to sign in.',
          });
        }
        return;
      }

      const res = await apiRequest<{
        token: string;
        user: AuthUser;
        profile: Profile;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, full_name: fullName }),
      });

      localStorage.setItem(LOCAL_AUTH_TOKEN_KEY, res.token);
      setUser(res.user);
      setProfile(res.profile);
      addToast({
        variant: 'success',
        title: 'Account created',
        description: `Signed in as ${res.user.email}.`,
      });
    },
    [addToast, loadSupabaseProfile]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw new Error(error.message);
        if (data.user) {
          setUser({ id: data.user.id, email: data.user.email ?? '' });
          await loadSupabaseProfile(data.user.id, data.user.email ?? '');
        }
        addToast({
          variant: 'success',
          title: 'Signed in',
          description: 'Welcome back to SmartTask.',
        });
        return;
      }

      const res = await apiRequest<{
        token: string;
        user: AuthUser;
        profile: Profile;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      localStorage.setItem(LOCAL_AUTH_TOKEN_KEY, res.token);
      setUser(res.user);
      setProfile(res.profile);
      addToast({
        variant: 'success',
        title: 'Signed in',
        description: `Welcome back, ${res.profile.full_name || res.user.email}.`,
      });
    },
    [addToast, loadSupabaseProfile]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      } catch {
        // ignore logout network errors
      }
      localStorage.removeItem(LOCAL_AUTH_TOKEN_KEY);
    }
    setUser(null);
    setProfile(null);
    setRecoveryMode(false);
    addToast({
      variant: 'info',
      title: 'Signed out',
      description: 'Your session has been closed securely.',
    });
  }, [addToast]);

  const requestPasswordReset = useCallback(async (email: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (error) throw new Error(error.message);
      return {
        message: 'Password recovery instructions sent to your email address.',
        canResetInline: false,
      };
    }

    const res = await apiRequest<{ ok: boolean; message: string; accountExists: boolean }>(
      '/api/auth/recover',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
    return {
      message: res.message,
      canResetInline: res.accountExists,
    };
  }, []);

  const updatePassword = useCallback(
    async (newPassword: string, emailForLocalReset?: string) => {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (error) throw new Error(error.message);
        setRecoveryMode(false);
        addToast({
          variant: 'success',
          title: 'Password updated',
          description: 'Your account password has been updated.',
        });
        return;
      }

      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: emailForLocalReset, newPassword }),
      });
      setRecoveryMode(false);
      addToast({
        variant: 'success',
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
      });
    },
    [addToast]
  );

  const updateProfile = useCallback(
    async (fullName: string) => {
      if (!user) return;
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('profiles')
          .update({ full_name: fullName.trim() || null })
          .eq('id', user.id)
          .select()
          .single();
        if (error) throw new Error(error.message);
        setProfile(data as Profile);
        addToast({
          variant: 'success',
          title: 'Profile updated',
        });
        return;
      }

      const res = await apiRequest<{ profile: Profile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName }),
      });
      setProfile(res.profile);
      addToast({
        variant: 'success',
        title: 'Profile updated',
      });
    },
    [user, addToast]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authMode,
        recoveryMode,
        clearRecoveryMode: () => setRecoveryMode(false),
        signUp,
        signIn,
        signOut,
        requestPasswordReset,
        updatePassword,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
