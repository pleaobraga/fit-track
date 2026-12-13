import { cn } from './cn';

/** The variation of a workout ("Inferiores", "A1"), outlined in the accent colour as in the app. */
export function Tag({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block h-6 max-w-full flex-none truncate rounded-tag border border-accent px-2 text-[13px] leading-[22px] font-medium text-accent',
        className,
      )}
    >
      {children}
    </span>
  );
}
