import type { HTMLAttributes } from 'react';

import { cn } from './cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-card border border-line-1 bg-surface-1', className)} {...props} />
  );
}
