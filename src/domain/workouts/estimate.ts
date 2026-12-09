/** Sets times the time per set, plus the rest between sets (none after the last one). */
export function estimateSeconds(
  setCount: number,
  secondsPerSet: number,
  restSeconds: number,
): number {
  if (setCount <= 0) return 0;
  return setCount * secondsPerSet + (setCount - 1) * restSeconds;
}

/** "49 min", "75 min": rounded to the nearest minute, at least 1 when there is some time (a workout's time; an estimate uses `formatEstimate`). */
export function formatMinutes(seconds: number): string {
  if (seconds <= 0) return '0 min';
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/**
 * A time estimate: "49 min" under an hour (as `formatMinutes`), then hours and minutes: "1 h",
 * "1 h 15 min", "21 h 22 min". Rounded to the minute first, so 59 min 30 s is "1 h".
 */
export function formatEstimate(seconds: number): string {
  if (seconds <= 0) return '0 min';
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
