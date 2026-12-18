import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  CategoryDistributionChart,
  CompletedVsPendingChart,
  DailyProductivityChart,
  PeriodBarChart,
  PriorityDistributionChart,
} from '@/components/analytics/AnalyticsCharts';
import {
  buildCategoryDistribution,
  buildDailyProductivity,
  buildMonthlyCompletion,
  buildPriorityDistribution,
  buildStatusBreakdown,
  buildWeeklyCompletion,
} from '@/components/analytics/analyticsUtils';
import { useTasks } from '@/contexts/TaskContext';

export function AnalyticsPage() {
  const { tasks, categories, loading } = useTasks();
  const [dailyRange, setDailyRange] = useState<7 | 14 | 30>(14);

  const analytics = useMemo(() => {
    return {
      daily: buildDailyProductivity(tasks, dailyRange),
      weekly: buildWeeklyCompletion(tasks, 6),
      monthly: buildMonthlyCompletion(tasks, 6),
      byCategory: buildCategoryDistribution(tasks, categories),
      byPriority: buildPriorityDistribution(tasks),
      status: buildStatusBreakdown(tasks),
    };
  }, [tasks, categories, dailyRange]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productivity Analytics"
        description="Interactive daily, weekly, monthly, category, and priority visualizations backed by database records."
        actions={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setDailyRange(days)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  dailyRange === days
                    ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {days}D
              </button>
            ))}
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : tasks.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title="No analytics data available yet"
              description="Create and complete tasks to populate interactive daily, weekly, monthly, category, and priority charts."
            />
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Total Tracked
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                  {analytics.status.total}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Completed
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {analytics.status.completed}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Pending / Active
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {analytics.status.pending}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Completion Rate
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                  {analytics.status.completionRate}%
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <DailyProductivityChart data={analytics.daily} daysCount={dailyRange} />
            <CompletedVsPendingChart
              data={analytics.status.chartData}
              completionRate={analytics.status.completionRate}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <PeriodBarChart
              title="Weekly Task Completion"
              description="6-week velocity comparing created vs. completed tasks"
              data={analytics.weekly}
            />
            <PeriodBarChart
              title="Monthly Task Completion"
              description="6-month trend of task intake and completion"
              data={analytics.monthly}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CategoryDistributionChart data={analytics.byCategory} />
            <PriorityDistributionChart data={analytics.byPriority} />
          </div>
        </>
      )}
    </div>
  );
}
