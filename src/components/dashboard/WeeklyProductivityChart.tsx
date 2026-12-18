import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, TrendingUp } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateISO } from '@/lib/utils';
import type { Task } from '@/types';

interface WeeklyProductivityChartProps {
  tasks: Task[];
  completionPct: number;
  loading: boolean;
  onOpenNewTask: () => void;
}

export function WeeklyProductivityChart({
  tasks,
  completionPct,
  loading,
  onOpenNewTask,
}: WeeklyProductivityChartProps) {
  const chartData = useMemo(() => {
    const today = new Date();
    const days: Array<{ iso: string; label: string; created: number; completed: number }> = [];

    for (let offset = 6; offset >= 0; offset--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - offset);
      const iso = formatDateISO(dt);
      const label = new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
      }).format(dt);

      const created = tasks.filter((t) => t.created_at.slice(0, 10) === iso).length;
      const completed = tasks.filter(
        (t) => t.completed_at && t.completed_at.slice(0, 10) === iso
      ).length;

      days.push({ iso, label, created, completed });
    }

    return days;
  }, [tasks]);

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div>
          <CardTitle>Weekly Productivity</CardTitle>
          <CardDescription>
            Tasks created vs. completed across the last 7 days
          </CardDescription>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
              Completion Rate
            </span>
            <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
              {completionPct}%
            </span>
          </div>
          <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-slate-100 sm:block dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full rounded-xl" />
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={<TrendingUp className="h-5 w-5" />}
            title="No productivity data yet"
            description="Create and complete tasks to visualize your 7-day productivity velocity."
            action={
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={onOpenNewTask}
              >
                Create First Task
              </Button>
            }
          />
        ) : (
          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={6}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148, 163, 184, 0.2)"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                />
                <Bar
                  dataKey="created"
                  name="Created"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
