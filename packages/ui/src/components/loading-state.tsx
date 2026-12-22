'use client';

import * as React from 'react';
import { cn } from '../utils';

export interface LoadingStateProps {
  label?: string;
  rows?: number;
  variant?: 'page' | 'inline' | 'table';
  className?: string;
}

function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('block animate-pulse rounded-md bg-muted', className)} />;
}

export function LoadingState({
  label = 'Loading',
  rows = 4,
  variant = 'page',
  className,
}: LoadingStateProps) {
  const count = Math.max(1, Math.min(12, Math.floor(rows)));
  if (variant === 'inline') {
    return (
      <div role="status" aria-live="polite" aria-busy="true" className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}>
        <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-e-transparent" />
        <span>{label}</span>
      </div>
    );
  }

  return (
    <section role="status" aria-live="polite" aria-busy="true" aria-label={label} className={cn('space-y-3', className)}>
      {variant === 'page' ? (
        <div className="space-y-2">
          <Skeleton className="h-6 w-1/3 max-w-64" />
          <Skeleton className="h-4 w-2/3 max-w-md" />
        </div>
      ) : null}
      <div className={cn('space-y-2', variant === 'table' && 'rounded-lg border border-border p-3')}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-2/5" />
              <Skeleton className="h-3 w-4/5" />
            </div>
            {variant === 'table' ? <Skeleton className="h-7 w-20 shrink-0" /> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
