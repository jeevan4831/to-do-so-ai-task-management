import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { AuthPage } from './AuthPage';
import { Skeleton } from '@/components/ui/Skeleton';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading, recoveryMode } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-zinc-950">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  if (!user || recoveryMode) {
    return <AuthPage />;
  }

  return <>{children}</>;
}
