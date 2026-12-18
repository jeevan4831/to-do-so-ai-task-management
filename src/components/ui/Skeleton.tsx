import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-slate-200/75 dark:bg-zinc-800',
        className
      )}
    />
  );
}

export function KpiCardSkeleton() {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
      <Skeleton className="mt-4 h-7 w-16" />
      <Skeleton className="mt-2 h-3 w-32" />
    </div>
  );
}

export function TaskRowSkeleton() {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 last:border-b-0 dark:border-zinc-800/80">
      <div className="flex items-center gap-3">
        <Skeleton className="h-4 w-4 rounded-sm" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-3 w-36" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-16 rounded-md" />
        <Skeleton className="h-5 w-20 rounded-md" />
      </div>
    </div>
  );
}
