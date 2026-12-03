/** Sets times the time per set, plus the rest between sets (none after the last one). */
export function estimateSeconds(
  setCount: number,
  secondsPerSet: number,
  restSeconds: number,
): number {
  if (setCount <= 0) return 0;
  return setCount * secondsPerSet + (setCount - 1) * restSeconds;
}

/** "49 min": rounded to the nearest minute, at least 1 when there is some time. */
export function formatMinutes(seconds: number): string {
  if (seconds <= 0) return '0 min';
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}
