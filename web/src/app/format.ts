import { formatDayMonth, formatTime } from '@/domain/dates';
import { formatMinutes } from '@/domain/workouts/estimate';

/** "12/12, 14:53": when a copy arrived. */
export function receivedText(at: number): string {
  return `${formatDayMonth(at)}, ${formatTime(at)}`;
}

/** "1,4 MB", "356 KB". */
export function sizeText(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** "54 min", as the app writes a workout's time (never "cerca de" nor "~"). */
export function minutesText(ms: number): string {
  return formatMinutes(ms / 1000);
}
