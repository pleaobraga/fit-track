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

/** `dd/mm/aaaa` from a `yyyy-mm-dd` string. */
export function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** Local midnight of a `yyyy-mm-dd` day. */
export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

const WEEKDAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** Lowercase month names in Portuguese, January first. */
export const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** Lowercase weekday in Portuguese, e.g. "sexta". */
export function weekdayName(date: Date): string {
  return WEEKDAY_NAMES[date.getDay()] ?? '';
}

/** "segunda, 30 de novembro" in the date's local time. */
export function formatLongDate(date: Date): string {
  return `${weekdayName(date)}, ${date.getDate()} de ${MONTH_NAMES[date.getMonth()]}`;
}

/** `dd/mm` in the device's local time. */
export function formatDayMonth(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

/** `dd/mm` from a `yyyy-mm-dd` string. */
export function formatIsoDayMonth(iso: string): string {
  const [, month, day] = iso.split('-');
  return `${day}/${month}`;
}

/** "hoje" when `date` is `today`, else "24/11": the column of the open workout in the comparison table. */
export function dayColumnLabel(date: string, today: string): string {
  return date === today ? 'hoje' : formatIsoDayMonth(date);
}

/** `hh:mm` in the device's local time. */
export function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `hh:mm – hh:mm` in the device's local time, falling back to `startedAt` when `endedAt` is missing. */
export function formatTimeRange(startedAt: number, endedAt: number | null): string {
  return `${formatTime(startedAt)} – ${formatTime(endedAt ?? startedAt)}`;
}
