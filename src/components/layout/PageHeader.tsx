import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800/80">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
          {title}
        </h2>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-zinc-400">
          {description}
        </p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
