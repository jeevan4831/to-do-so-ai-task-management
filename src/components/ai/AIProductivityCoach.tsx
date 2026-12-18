import { useState } from 'react';
import { AlertTriangle, Lightbulb, Sparkles, TrendingUp } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useTasks } from '@/contexts/TaskContext';
import { useToast } from '@/contexts/ToastContext';
import { aiService } from '@/services/aiService';
import type { AIProductivityAnalysis } from '@/types';

export function AIProductivityCoach({ geminiReady }: { geminiReady: boolean }) {
  const { tasks } = useTasks();
  const { addToast } = useToast();
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AIProductivityAnalysis | null>(null);

  const handleAnalyze = async () => {
    if (tasks.length === 0) {
      addToast({
        variant: 'warning',
        title: 'No tasks to analyze',
        description: 'Add tasks to your workspace before running a productivity analysis.',
      });
      return;
    }

    try {
      setAnalyzing(true);
      const result = await aiService.analyzeProductivity(tasks);
      setAnalysis(result);
    } catch (err) {
      addToast({
        variant: 'error',
        title: 'Productivity analysis failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Workload &amp; Productivity Diagnostics</CardTitle>
            <CardDescription>
              Analyze your {tasks.length} persisted task(s) to identify bottlenecks, priority adjustments, and realistic daily blocks.
            </CardDescription>
          </div>
          <Button
            variant="primary"
            size="sm"
            loading={analyzing}
            disabled={!geminiReady}
            icon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() => void handleAnalyze()}
          >
            Analyze My Workload
          </Button>
        </CardHeader>

        {!analysis && (
          <CardContent>
            <EmptyState
              icon={<TrendingUp className="h-5 w-5" />}
              title="Ready to analyze your task database"
              description={
                geminiReady
                  ? 'Click "Analyze My Workload" to generate personalized priority recommendations, bottleneck detection, and an optimized daily schedule.'
                  : 'Configure GEMINI_API_KEY in .env on the server to enable live Gemini productivity coaching.'
              }
            />
          </CardContent>
        )}
      </Card>

      {analysis && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Executive Assessment</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
                {analysis.productivity_summary}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Workload Bottlenecks
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-zinc-300">
                {analysis.bottlenecks.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-indigo-500" />
                Suggested Improvements
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-zinc-300">
                {analysis.improvements.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {analysis.priority_recommendations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Priority Recommendations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {analysis.priority_recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200/80 p-3 dark:border-zinc-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        {rec.task_title}
                      </span>
                      <Badge variant="indigo">{rec.recommended_priority}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      {rec.reason}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {analysis.suggested_daily_schedule.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recommended Daily Schedule</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {analysis.suggested_daily_schedule.map((slot, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200/80 p-3 dark:border-zinc-800"
                  >
                    <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      {slot.time_block}
                    </span>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-zinc-100">
                      {slot.task_title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                      {slot.rationale}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
