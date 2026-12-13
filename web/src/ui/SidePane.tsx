import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from './cn';

/** The room kept under the column, in px. */
const BOTTOM = 24;

/**
 * The list column of a list-and-detail page: it stays in place while the page scrolls, and its
 * list scrolls on its own, so a long list never pushes the detail away. Its height always ends at
 * the bottom of the window, wherever the page is scrolled.
 */
export function SidePane({ children, className }: { children: ReactNode; className?: string }) {
  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = pane.current;
    if (!element) return;
    const scroller = element.closest('main') ?? window;
    const fit = () => {
      const top = Math.max(element.getBoundingClientRect().top, BOTTOM);
      element.style.maxHeight = `${Math.max(240, window.innerHeight - top - BOTTOM)}px`;
    };
    fit();
    scroller.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    return () => {
      scroller.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, []);
  return (
    <div
      ref={pane}
      className={cn('sticky top-6 flex min-w-0 flex-col gap-3 self-start', className)}
    >
      {children}
    </div>
  );
}

/** The classes of the scrolling list inside a `SidePane`. */
export const SIDE_LIST = 'min-h-0 overflow-y-auto overscroll-contain';
