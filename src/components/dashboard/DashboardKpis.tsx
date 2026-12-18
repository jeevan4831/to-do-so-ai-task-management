import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CircleDot,
  Clock,
  Layers,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { KpiCardSkeleton } from '@/components/ui/Skeleton';

export interface DashboardStats {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  overdue: number;
  todayCount: number;
  completionPct: number;
}

export function DashboardKpis({
  stats,
  loading,
}: {
  stats: DashboardStats;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <KpiCardSkeleton key={idx} />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Total Tasks',
      value: stats.total,
      sub: 'All tracked items',
      icon: Layers,
      accent: 'text-slate-600 dark:text-zinc-300',
    },
    {
      label: 'Completed',
      value: stats.completed,
      sub: `${stats.completionPct}% completion rate`,
      icon: CheckCircle2,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Pending',
      value: stats.pending,
      sub: 'Waiting in To Do',
      icon: CircleDot,
      accent: 'text-slate-600 dark:text-zinc-300',
    },
    {
      label: 'In Progress',
      value: stats.inProgress,
      sub: 'Currently active',
      icon: Clock,
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'Overdue',
      value: stats.overdue,
      sub: stats.overdue > 0 ? 'Past deadline' : 'On schedule',
      icon: AlertTriangle,
      accent:
        stats.overdue > 0
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-slate-500 dark:text-zinc-400',
    },
    {
      label: "Today's Tasks",
      value: stats.todayCount,
      sub: 'Due or starting today',
      icon: CalendarClock,
      accent: 'text-sky-600 dark:text-sky-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-slate-500 dark:text-zinc-400">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 shrink-0 ${card.accent}`} />
              </div>
              <p className="mt-2.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-zinc-100">
                {card.value}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                {card.sub}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
