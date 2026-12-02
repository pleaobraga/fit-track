import { useState } from 'react';

/** How long a foot ignores presses after the thing under its finger changed: a double tap would land on the new one. */
export const ACTION_CHANGE_GUARD_MS = 500;

/** The clock the guard reads, apart from `Date.now` so a test can move it by itself. */
export const footClock = { now: (): number => Date.now() };

type Options = {
  /** Start the guard at mount too (a screen just opened). Default: true. */
  atMount?: boolean;
};

/**
 * The guard of a foot button, for the second tap of a double tap. It returns `isGuarded()`, which a
 * press handler asks first. The guard (re)starts when `kind` changes (the foot's action changed
 * type), when `covered` goes from true to false (a sheet or a question over the foot closed: its
 * bottom button is drawn where the foot is) and, unless `atMount` is false, at mount.
 */
export function useFootGuard(
  kind: string,
  covered: boolean,
  { atMount = true }: Options = {},
): () => boolean {
  // When the guard last started.
  const [tracked, setTracked] = useState(() => ({
    kind,
    covered,
    changedAt: atMount ? footClock.now() : -Infinity,
  }));
  if (tracked.kind !== kind || tracked.covered !== covered) {
    const restarts = tracked.kind !== kind || tracked.covered;
    setTracked({ kind, covered, changedAt: restarts ? footClock.now() : tracked.changedAt });
  }
  return () => footClock.now() - tracked.changedAt < ACTION_CHANGE_GUARD_MS;
}
