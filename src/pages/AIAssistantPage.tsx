import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, RefreshCw, Send, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AITaskReviewList } from '@/components/ai/AITaskReviewList';
import { AIProductivityCoach } from '@/components/ai/AIProductivityCoach';
import { useTasks } from '@/contexts/TaskContext';
import { useToast } from '@/contexts/ToastContext';
import {
  aiService,
  type AIPlanningMode,
  type AIStatusResponse,
} from '@/services/aiService';
import type { AITaskPlanResponse } from '@/types';

const EXAMPLE_PROMPTS = [
  'I have a college assignment, an ML project, and an exam next week.',
  'Launch a new SaaS marketing landing page in 10 days with design, copy, QA, and analytics.',
  'Organize my weekly sprint deliverables: API refactor, security audit, and stakeholder demo.',
];

export function AIAssistantPage() {
  const { tasks } = useTasks();
  const { addToast } = useToast();

  const [tab, setTab] = useState<'planner' | 'coach'>('planner');
  const [status, setStatus] = useState<AIStatusResponse | null>(null);
  const [mode, setMode] = useState<AIPlanningMode>('tasks');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [plan, setPlan] = useState<AITaskPlanResponse | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const next = await aiService.getStatus();
      setStatus(next);
      return next;
    } catch {
      const fallback = { configured: false, model: 'gemini-3.5-flash-lite' };
      setStatus(fallback);
      return fallback;
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      addToast({
        variant: 'warning',
        title: 'Prompt required',
        description: 'Describe your project, deadlines, or goals for Gemini to plan.',
      });
      return;
    }

    try {
      setGenerating(true);
      const generated = await aiService.generatePlan(prompt.trim(), mode, tasks);
      setPlan(generated);
      addToast({
        variant: 'success',
        title: 'AI plan ready for review',
        description: `Generated ${generated.tasks.length} task(s). Review and confirm before saving.`,
      });
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'AI planning failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setGenerating(false);
    }
  };

  const geminiReady = Boolean(status?.configured);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Productivity Assistant"
        description="Google Gemini planning engine via secure server-side proxy — review & confirm before saving."
        actions={
          <Badge variant={geminiReady ? 'emerald' : 'amber'}>
            {geminiReady
              ? `Gemini Active (${status?.model})`
              : 'GEMINI_API_KEY Required in .env'}
          </Badge>
        }
      />

      {status && !status.configured && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Server-Side Gemini API Key Not Configured</p>
              <p className="mt-1 leading-relaxed">
                Add <code className="font-mono">GEMINI_API_KEY=your-key</code> to your{' '}
                <code className="font-mono">.env</code> file (never prefixed with{' '}
                <code className="font-mono">VITE_</code>), save the file, and click Refresh Status. Your API key stays strictly on the Express backend.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void refreshStatus()}
            className="shrink-0 self-start sm:self-center"
          >
            Refresh Status
          </Button>
        </div>
      )}

      {/* Mode Switcher Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => setTab('planner')}
          className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            tab === 'planner'
              ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          Task &amp; Project Planner
        </button>
        <button
          type="button"
          onClick={() => setTab('coach')}
          className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            tab === 'coach'
              ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          Productivity Coach &amp; Analysis
        </button>
      </div>

      {tab === 'planner' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Generate Structured Tasks &amp; Schedule
                </CardTitle>
                <CardDescription>
                  Describe upcoming deadlines, large projects, or messy goals in plain language.
                </CardDescription>
              </div>
              <select
                aria-label="Planning mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as AIPlanningMode)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
              >
                <option value="tasks">Natural Language → Tasks</option>
                <option value="breakdown">Project Breakdown</option>
                <option value="schedule">Daily Schedule &amp; Deadlines</option>
              </select>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleGenerate} className="space-y-3">
                <textarea
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., I have a college assignment, an ML project, and an exam next week."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {EXAMPLE_PROMPTS.map((sample, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPrompt(sample)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 transition-colors hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Try example #{idx + 1}
                      </button>
                    ))}
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={generating}
                    icon={<Send className="h-3.5 w-3.5" />}
                  >
                    Generate Plan
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {plan && (
            <AITaskReviewList
              key={plan.summary + plan.tasks.length}
              summary={plan.summary}
              schedule={plan.recommended_schedule}
              initialTasks={plan.tasks}
              onSaved={() => {
                setPlan(null);
                setPrompt('');
              }}
              onDiscard={() => setPlan(null)}
            />
          )}
        </div>
      ) : (
        <AIProductivityCoach geminiReady={geminiReady} />
      )}
    </div>
  );
}
