import { Dialog as Radix } from 'radix-ui';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from './cn';

/** A dialog over the page (shadcn's, in the app's colours). */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  width = 560,
  closable = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  width?: number;
  closable?: boolean;
}) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-[rgba(3,9,13,0.72)]" />
        <Radix.Content
          className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-sheet border border-line-2 bg-surface-1 p-7 shadow-2xl focus:outline-none"
          style={{ width: `min(${width}px, calc(100vw - 32px))` }}
          onEscapeKeyDown={(event) => !closable && event.preventDefault()}
          onPointerDownOutside={(event) => !closable && event.preventDefault()}
        >
          <Radix.Title className="pr-10 font-condensed text-[30px] leading-9">{title}</Radix.Title>
          {description ? (
            <Radix.Description className="mt-2 text-[15px] leading-6 text-text-secondary">
              {description}
            </Radix.Description>
          ) : (
            <Radix.Description className="sr-only">{title}</Radix.Description>
          )}
          {children}
          {closable && (
            <Radix.Close
              className={cn(
                'absolute top-5 right-5 flex size-11 items-center justify-center rounded-full text-text-muted hover:bg-surface-2',
              )}
              aria-label="Fechar"
            >
              <X size={20} />
            </Radix.Close>
          )}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
