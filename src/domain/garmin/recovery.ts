import { formatTime, todayIsoDate } from '@/domain/dates';
import { addDays } from '@/domain/planning/calendar';

/**
 * Whether the recovery time read from the workout file has been checked against the watch. Until
 * it is, the app shows no recovery number at all: the ring, "Recuperado às" and the line of
 * Treino concluído stay out, and only Body Battery, HRV and the resting heart rate show.
 */
export const RECOVERY_CHECKED = false;

/** How long "Recuperado" shows after the recovery ends; after that, "nada a recuperar". */
export const RECOVERED_SHOWS_MS = 48 * 60 * 60 * 1000;

/** The last workout with the watch that has a recovery time. */
export type RecoverySource = { endedAt: number; recoveryMinutes: number };

export type Recovery =
  | {
      state: 'recovering';
      leftMinutes: number;
      /** The part still left, 0 to 1, for the ring. */
      fraction: number;
      readyAt: number;
      endedAt: number;
      recoveryMinutes: number;
    }
  | { state: 'recovered'; since: number }
  /** `daysWithout`: whole days since the day of the last workout with the watch; null with none. */
  | { state: 'none'; daysWithout: number | null };

const MINUTE = 60_000;

function daysApart(from: number, to: number): number {
  const a = todayIsoDate(new Date(from));
  const b = todayIsoDate(new Date(to));
  let days = 0;
  for (let day = a; day < b; day = addDays(day, 1)) days += 1;
  return days;
}

export function recoveryOf(source: RecoverySource | null, now: number): Recovery {
  if (source === null || source.recoveryMinutes <= 0) return { state: 'none', daysWithout: null };
  const readyAt = source.endedAt + source.recoveryMinutes * MINUTE;
  if (now < readyAt) {
    const leftMinutes = Math.ceil((readyAt - now) / MINUTE);
    return {
      state: 'recovering',
      leftMinutes,
      fraction: Math.min(1, leftMinutes / source.recoveryMinutes),
      readyAt,
      endedAt: source.endedAt,
      recoveryMinutes: source.recoveryMinutes,
    };
  }
  if (now - readyAt <= RECOVERED_SHOWS_MS) return { state: 'recovered', since: readyAt };
  return { state: 'none', daysWithout: daysApart(source.endedAt, now) };
}

/** The day of a moment against today: "hoje", "amanhã", "ontem" or "dd/mm". */
function dayWord(at: number, now: number): string {
  const day = todayIsoDate(new Date(at));
  const today = todayIsoDate(new Date(now));
  if (day === today) return 'hoje';
  if (day === addDays(today, 1)) return 'amanhã';
  if (day === addDays(today, -1)) return 'ontem';
  const [, month, date] = day.split('-');
  return `${date}/${month}`;
}

/** The middle of the ring: "7 h", or "40 min" in the last hour. */
export function leftText(leftMinutes: number): string {
  return leftMinutes >= 60 ? `${Math.round(leftMinutes / 60)} h` : `${leftMinutes} min`;
}

/** "15:30" and "hoje" (or "amanhã", or the date), for "Recuperado às". */
export function readyAtText(readyAt: number, now: number): { time: string; day: string } {
  return { time: formatTime(readyAt), day: dayWord(readyAt, now) };
}

/** "23 h depois do treino de ontem, segundo o relógio". */
export function afterWorkoutText(endedAt: number, recoveryMinutes: number, now: number): string {
  const day = dayWord(endedAt, now);
  return `${leftText(recoveryMinutes)} depois do treino de ${day}, segundo o relógio`;
}

/** "desde ontem às 21:40". */
export function recoveredSinceText(since: number, now: number): string {
  return `desde ${dayWord(since, now)} às ${formatTime(since)}`;
}

export function noRecoveryText(daysWithout: number | null): string {
  return daysWithout === null
    ? 'Sem treino recente com o relógio: nada a recuperar. Os outros números seguem abaixo.'
    : `Sem treino com o relógio nos últimos ${daysWithout} dias: nada a recuperar. Os outros números seguem abaixo.`;
}
