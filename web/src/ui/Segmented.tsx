import type { ReactNode } from 'react';

import { cn } from './cn';

export type SegmentedOption<T extends string> = { value: T; label: string; icon?: ReactNode };

/** A row of choices in a recessed track, the chosen one raised (the app's `Segmented`). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap gap-0.5 rounded-[12px] border border-line-1 bg-surface-0 p-1"
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-[9px] px-3.5 text-[14.5px] font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-accent',
              on ? 'bg-surface-3 text-text' : 'text-text-muted hover:text-text-secondary',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
