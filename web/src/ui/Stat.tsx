import type { ReactNode } from 'react';

import { Card } from './Card';
import { cn } from './cn';

/** A number card: the label, the icon beside the number (never beside the label) and a foot line. */
export function Stat({
  label,
  icon,
  children,
  foot,
  className,
}: {
  label: ReactNode;
  icon: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('@container flex min-w-0 flex-col px-5 py-4', className)}>
      <span className="truncate text-[14px] text-text-muted">{label}</span>
      <span className="mt-1.5 flex min-w-0 items-center gap-2.5 font-condensed text-[min(32px,13.5cqw)] leading-10">
        <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-surface-0">
          {icon}
        </span>
        <span className="flex min-w-0 items-center gap-2 truncate">{children}</span>
      </span>
      {foot !== undefined && (
        <span className="mt-1 truncate text-[13px] text-text-muted">{foot}</span>
      )}
    </Card>
  );
}

/** "POR GRUPO MUSCULAR", the small caps title over a list or a card. */
export function SectionTitle({
  children,
  icon,
  right,
}: {
  children: ReactNode;
  icon?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mt-7 mb-3 flex items-end justify-between">
      <h2 className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-text-muted uppercase">
        {icon}
        {children}
      </h2>
      {right}
    </div>
  );
}

/** The title of a card, with its icon and a muted note. */
export function CardTitle({
  icon,
  children,
  note,
}: {
  icon: ReactNode;
  children: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 text-[16px] font-semibold">
      {icon}
      {children}
      {note && <span className="ml-1 text-[13px] font-normal text-text-muted">{note}</span>}
    </div>
  );
}

/** A muted line for a list or a chart with nothing to show. */
export function Empty({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 px-5 py-5 text-[14.5px] text-text-muted">
      {icon}
      {children}
    </p>
  );
}
