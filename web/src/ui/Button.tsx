import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';

import { cn } from './cn';

const button = cva(
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-button px-4 text-[15px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50',
  {
    variants: {
      kind: {
        fill: 'bg-accent-fill text-on-accent hover:brightness-110',
        line: 'border border-line-2 text-accent hover:bg-surface-2',
        danger: 'bg-danger-strong text-on-danger-strong hover:brightness-110',
        quiet: 'text-text-secondary hover:bg-surface-2',
      },
      size: { md: '', sm: 'h-10 px-3 text-sm' },
    },
    defaultVariants: { kind: 'fill', size: 'md' },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>;

export function Button({ className, kind, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(button({ kind, size }), className)} {...props} />;
}
