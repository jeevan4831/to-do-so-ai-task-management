import { useState, type FormEvent } from 'react';
import { Layers, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';

type AuthViewMode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthPage() {
  const {
    authMode,
    recoveryMode,
    clearRecoveryMode,
    signIn,
    signUp,
    requestPasswordReset,
    updatePassword,
  } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { addToast } = useToast();

  const [view, setView] = useState<AuthViewMode>(recoveryMode ? 'reset' : 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInfoMessage(null);
    setErrorMessage(null);

    try {
      setSubmitting(true);
      if (view === 'login') {
        await signIn(email, password);
      } else if (view === 'register') {
        await signUp(email, password, fullName);
        if (authMode === 'supabase') {
          setInfoMessage(
            'If email confirmation is enabled in Supabase, check your inbox or turn "Confirm email" OFF in Supabase Auth Providers to log in immediately.'
          );
        }
      } else if (view === 'forgot') {
        const res = await requestPasswordReset(email);
        setInfoMessage(res.message);
        if (res.canResetInline) {
          setView('reset');
        }
      } else if (view === 'reset') {
        await updatePassword(newPassword, email);
        clearRecoveryMode();
        setPassword('');
        setNewPassword('');
        setView('login');
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Unable to complete request.';
      const friendlyMsg = rawMsg.toLowerCase().includes('rate limit')
        ? 'Supabase email rate limit exceeded because "Confirm email" is enabled. Turn OFF Confirm email in Supabase Auth -> Providers -> Email, then try again.'
        : rawMsg.toLowerCase().includes('email not confirmed')
          ? 'This email is not confirmed yet. Confirm via your inbox or turn OFF "Confirm email" in Supabase Auth -> Providers -> Email.'
          : rawMsg;

      setErrorMessage(friendlyMsg);
      addToast({
        variant: 'error',
        title: 'Authentication error',
        description: friendlyMsg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 p-6 dark:bg-zinc-950">
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-indigo-600">
            <Layers className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
            SmartTask
          </span>
          <Badge variant={authMode === 'supabase' ? 'emerald' : 'neutral'}>
            {authMode === 'supabase' ? 'Supabase Auth' : 'Local Auth Server'}
          </Badge>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 cursor-pointer"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Centered Card */}
      <div className="mx-auto my-8 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
            {view === 'login' && 'Sign in to SmartTask'}
            {view === 'register' && 'Create your workspace account'}
            {view === 'forgot' && 'Recover your password'}
            {view === 'reset' && 'Set a new password'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {view === 'login' &&
              'Access your tasks, schedules, analytics, and Gemini AI planner.'}
            {view === 'register' &&
              'Start organizing deliverables with persistent workspace storage.'}
            {view === 'forgot' &&
              'Enter your account email to initiate password recovery.'}
            {view === 'reset' &&
              'Choose a strong password (minimum 6 characters).'}
          </p>
        </div>

        {errorMessage && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {errorMessage}
          </div>
        )}

        {infoMessage && (
          <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs leading-relaxed text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
            {infoMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {view === 'register' && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          {view !== 'reset' && (
            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          {(view === 'login' || view === 'register') && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Password
                </label>
                {view === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setInfoMessage(null);
                      setErrorMessage(null);
                      setView('forgot');
                    }}
                    className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          {view === 'reset' && (
            <div>
              <label
                htmlFor="auth-new-password"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-new-password"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            className="w-full"
          >
            {view === 'login' && 'Sign In'}
            {view === 'register' && 'Create Account'}
            {view === 'forgot' && 'Send Recovery Instructions'}
            {view === 'reset' && 'Update Password'}
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
          {view === 'login' ? (
            <>
              New to SmartTask?{' '}
              <button
                type="button"
                onClick={() => {
                  setInfoMessage(null);
                  setErrorMessage(null);
                  setView('register');
                }}
                className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setInfoMessage(null);
                  setErrorMessage(null);
                  setView('login');
                }}
                className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
              >
                Back to sign in
              </button>
            </>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400 dark:text-zinc-500">
        SmartTask Workspace &bull; User-isolated database &amp; session security
      </p>
    </div>
  );
}
