import { cn } from './cn';

/** The variation of a workout ("Inferiores", "A1"), outlined in the accent colour as in the app. */
export function Tag({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-tag border border-accent px-2 text-[13px] font-medium text-accent',
        className,
      )}
    >
      {children}
    </span>
  );
}
