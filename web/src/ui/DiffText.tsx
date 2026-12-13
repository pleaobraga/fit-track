import type { Diff } from '@/domain/analysis/comparison';

import { cn } from './cn';

/**
 * "▲ 2.769 kg" in green, "▼ 1.440 kg" in red, nothing when it stayed the same. `unit={false}`
 * drops the "kg" where the column says it (the "vs dd/mm" column of the sets table, mockup 282).
 */
export function DiffText({
  diff,
  className,
  unit = true,
}: {
  diff: Diff | null;
  className?: string;
  unit?: boolean;
}) {
  if (!diff || diff.direction === 'same') return null;
  const up = diff.direction === 'up';
  return (
    <span
      className={cn('font-semibold', up ? 'text-up' : 'text-danger', className)}
      aria-label={diff.spoken}
    >
      {up ? '▲' : '▼'} {unit ? diff.text : diff.text.replace(/ kg$/, '')}
    </span>
  );
}
