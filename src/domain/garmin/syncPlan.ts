import { todayIsoDate } from '@/domain/dates';
import { addDays } from '@/domain/planning/calendar';

/*
 * What a sync asks Garmin for. Never anything before the first workout saved in the app; the
 * last 3 days always again (today's numbers keep changing and the watch may send late); the days
 * before what is stored when the first workout moved back. When a sync runs is not decided here
 * but by the user's tap and `dailyTryDue`.
 */

/** The longest window one summary request covers. */
export const WINDOW_DAYS = 31;
/** How far back every sync reaches again. */
export const AGAIN_DAYS = 3;

export type DayRange = { from: string; to: string };

/** Pieces of at most `WINDOW_DAYS` days, oldest first. */
export function windows(range: DayRange): DayRange[] {
  const pieces: DayRange[] = [];
  let from = range.from;
  while (from <= range.to) {
    const end = addDays(from, WINDOW_DAYS - 1);
    const to = end < range.to ? end : range.to;
    pieces.push({ from, to });
    from = addDays(to, 1);
  }
  return pieces;
}

export function rangesToFetch(input: {
  firstWorkoutDate: string | null;
  storedFrom: string | null;
  lastSyncDate: string | null;
  today: string;
}): DayRange[] {
  const start = input.firstWorkoutDate ?? input.today;
  if (start > input.today) return [];
  if (input.storedFrom === null || input.lastSyncDate === null) {
    return [{ from: start, to: input.today }];
  }
  const again = addDays(
    input.lastSyncDate < input.today ? input.lastSyncDate : input.today,
    -AGAIN_DAYS,
  );
  const ranges: DayRange[] = [];
  if (start < input.storedFrom) {
    const missingTo = addDays(input.storedFrom, -1);
    ranges.push({ from: start, to: missingTo < again ? missingTo : addDays(again, -1) });
  }
  ranges.push({ from: again > start ? again : start, to: input.today });
  return ranges.filter((range) => range.from <= range.to);
}

/**
 * True when no sync, worked or not, was tried on today's calendar day. Never while the key is
 * refused: the try could only fail (mockup 271); "Atualizar" still asks.
 */
export function dailyTryDue(input: {
  lastTryAt: number | null;
  now: number;
  refused: boolean;
}): boolean {
  if (input.refused) return false;
  if (input.lastTryAt === null) return true;
  return todayIsoDate(new Date(input.lastTryAt)) !== todayIsoDate(new Date(input.now));
}
