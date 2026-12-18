import { Activity, CheckCircle2, FolderKanban, PlusCircle, RotateCcw, Trash2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { TaskRowSkeleton } from '@/components/ui/Skeleton';
import type { ActivityLog } from '@/types';

function formatRelativeTime(isoTimestamp: string): string {
  const diffMs = Date.now() - new Date(isoTimestamp).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(isoTimestamp));
}

function getActionIcon(action: string) {
  switch (action) {
    case 'task_completed':
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
    case 'task_reopened':
      return <RotateCcw className="h-3.5 w-3.5 text-amber-500" />;
    case 'task_deleted':
    case 'category_deleted':
      return <Trash2 className="h-3.5 w-3.5 text-rose-500" />;
    case 'category_created':
    case 'category_updated':
      return <FolderKanban className="h-3.5 w-3.5 text-sky-500" />;
    default:
      return <PlusCircle className="h-3.5 w-3.5 text-indigo-500" />;
  }
}

export function RecentActivityCard({
  logs,
  loading,
}: {
  logs: ActivityLog[];
  loading: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Audit trail of workspace task and category events</CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div>
            <TaskRowSkeleton />
            <TaskRowSkeleton />
            <TaskRowSkeleton />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No recorded activity yet"
            description="Task creations, updates, completions, and category changes will be logged here."
          />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {logs.slice(0, 8).map((log) => (
              <li
                key={log.id}
                className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 shrink-0">{getActionIcon(log.action)}</span>
                  <p className="truncate text-xs text-slate-700 dark:text-zinc-300">
                    {log.details ?? log.action.replace('_', ' ')}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] tabular-nums text-slate-400 dark:text-zinc-500">
                  {formatRelativeTime(log.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
