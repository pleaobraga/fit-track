import type { Timing } from './types';

/** A running clock that starts at `now`. */
export function startTiming(now: number): Timing {
  return {
    startedAt: now,
    endedAt: null,
    pausedAt: null,
    segmentStartedAt: now,
    elapsedMs: 0,
    lastSetAt: null,
    elapsedAtLastSetMs: 0,
  };
}

/** Closes the current segment into `elapsedMs`. Pausing twice changes nothing. */
export function pauseTiming(t: Timing, now: number): Timing {
  if (t.pausedAt !== null || t.endedAt !== null) return { ...t };
  return { ...t, pausedAt: now, elapsedMs: t.elapsedMs + (now - t.segmentStartedAt) };
}

/** Opens a new segment at `now`. */
export function resumeTiming(t: Timing, now: number): Timing {
  return { ...t, pausedAt: null, segmentStartedAt: now };
}

/** Remembers when the set was done and how much counted time had passed by then. */
export function markSetDone(t: Timing, now: number): Timing {
  return { ...t, lastSetAt: now, elapsedAtLastSetMs: elapsedNow(t, now) };
}

/** Ends the workout at the last set: time after it does not count. */
export function finishTiming(t: Timing): Timing {
  return { ...t, endedAt: t.lastSetAt ?? t.startedAt, elapsedMs: t.elapsedAtLastSetMs };
}

/** Continues an ended workout, keeping the time already counted. */
export function reopenTiming(t: Timing, now: number): Timing {
  return { ...t, endedAt: null, pausedAt: null, segmentStartedAt: now };
}

/** Counted time at `now`: frozen while paused or ended. */
export function elapsedNow(t: Timing, now: number): number {
  if (t.pausedAt !== null || t.endedAt !== null) return t.elapsedMs;
  return t.elapsedMs + (now - t.segmentStartedAt);
}

/** The latest of segment start, last set and pause. */
export function lastActivityAt(t: Timing): number {
  return Math.max(t.segmentStartedAt, t.lastSetAt ?? 0, t.pausedAt ?? 0);
}
