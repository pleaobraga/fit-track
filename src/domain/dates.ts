function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Today's date in the device's local time, as `yyyy-mm-dd`. */
export function todayIsoDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** `dd/mm/aaaa` in the device's local time. */
export function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** `dd/mm/aaaa, hh:mm` in the device's local time. */
export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${formatDate(timestamp)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
