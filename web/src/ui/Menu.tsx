import { DropdownMenu } from 'radix-ui';
import type { ReactNode } from 'react';

import { cn } from './cn';

/** A menu that opens under its trigger (shadcn's dropdown, in the app's colours). */
export function Menu({
  trigger,
  children,
  align = 'end',
  width = 300,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  width?: number;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={8}
          className="z-30 rounded-[14px] border border-line-2 bg-surface-2 p-1.5 shadow-2xl"
          style={{ width }}
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function MenuItem({
  icon,
  label,
  sub,
  danger,
  accent,
  checked,
  onSelect,
}: {
  icon: ReactNode;
  label: string;
  sub?: string;
  danger?: boolean;
  accent?: boolean;
  checked?: boolean;
  onSelect: () => void;
}) {
  return (
    <DropdownMenu.Item
      onSelect={onSelect}
      className={cn(
        'flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-1.5 outline-none data-highlighted:bg-surface-3',
        checked && 'bg-surface-3',
      )}
    >
      {icon}
      <span className="flex-1">
        <span
          className={cn(
            'block text-[15px] font-medium',
            danger ? 'text-danger' : accent ? 'text-accent' : 'text-text',
          )}
        >
          {label}
        </span>
        {sub && <span className="block text-[12.5px] text-text-muted">{sub}</span>}
      </span>
      {checked && <span className="text-accent">✓</span>}
    </DropdownMenu.Item>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="mx-1 my-1.5 h-px bg-line-1" />;
}

/** A line of small text at the end of a menu, not something to choose (the site's version). */
export function MenuNote({ children }: { children: string }) {
  return (
    <DropdownMenu.Label className="px-3 pt-2 pb-1.5 text-[12px] text-text-faint">
      {children}
    </DropdownMenu.Label>
  );
}
