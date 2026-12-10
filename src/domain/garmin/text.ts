import { formatTime, todayIsoDate } from '@/domain/dates';
import { addDays } from '@/domain/planning/calendar';

import type { KeyValidity, SyncReason } from './types';

/*
 * The words the Garmin screens say, worked out from the state. Visible text is Brazilian
 * Portuguese, as drawn in mockups 257, 268 and 270.
 */

/** From this many days before the key's end the app warns (mockup 270 Tela 3 B). */
export const KEY_WARNING_DAYS = 7;

/** The last day the key is valid: the day it was connected plus the validity chosen. */
export function keyEndDate(connectedOn: string, validity: KeyValidity): string {
  return addDays(connectedOn, validity);
}

/** Whole days from `today` to `day` (negative once it is past). */
export function daysUntil(day: string, today: string): number {
  const [y1, m1, d1] = day.split('-').map(Number);
  const [y2, m2, d2] = today.split('-').map(Number);
  const a = Date.UTC(y1 ?? 1970, (m1 ?? 1) - 1, d1 ?? 1);
  const b = Date.UTC(y2 ?? 1970, (m2 ?? 1) - 1, d2 ?? 1);
  return Math.round((a - b) / 86_400_000);
}

/** Days left when the key is in its last week (0 on its last day or past it); null otherwise. */
export function keyWarningDays(keyEndsOn: string | null, today: string): number | null {
  if (keyEndsOn === null) return null;
  const left = daysUntil(keyEndsOn, today);
  if (left > KEY_WARNING_DAYS) return null;
  return Math.max(0, left);
}

/** "a chave vence em 6 dias", "a chave vence amanhã", "a chave vence hoje". */
export function keyWarningText(daysLeft: number): string {
  if (daysLeft <= 0) return 'a chave vence hoje';
  if (daysLeft === 1) return 'a chave vence amanhã';
  return `a chave vence em ${daysLeft} dias`;
}

/** dd/mm/aaaa of a yyyy-mm-dd day. */
export function longDate(day: string): string {
  const [year, month, date] = day.split('-');
  return `${date}/${month}/${year}`;
}

/** "hoje, 08:31", "ontem, 21:14" or "08/12, 21:14". */
export function updatedText(at: number, now: number): string {
  const day = todayIsoDate(new Date(at));
  const today = todayIsoDate(new Date(now));
  const time = formatTime(at);
  if (day === today) return `hoje, ${time}`;
  if (day === addDays(today, -1)) return `ontem, ${time}`;
  const [, month, date] = day.split('-');
  return `${date}/${month}, ${time}`;
}

/** "5 nos últimos 7 dias", "1 nos últimos 7 dias", "nenhum nos últimos 7 dias". */
export function workoutsWithWatchText(count: number): string {
  return count === 0 ? 'nenhum nos últimos 7 dias' : `${count} nos últimos 7 dias`;
}

/** "2.680": a whole number with the dot every three digits. */
export function groupThousands(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * The toast of a sync he started that did not go through, or null. `since` is the time of the
 * data on the phone ("hoje, 08:31"). A refused key is said by the screen of the key itself,
 * so `refusedToo` is off there.
 */
export function syncFailureText(
  reason: SyncReason | null,
  since: string | null,
  refusedToo = true,
): string | null {
  if (reason === 'offline') {
    return since === null ? 'Sem internet agora.' : `Sem internet agora. Os dados são de ${since}.`;
  }
  if (reason === 'limited') return 'A Garmin pediu um tempo. Tente de novo mais tarde.';
  if (reason === 'refused' && refusedToo) {
    return 'A Garmin não aceitou a chave. Troque em Configurações › Garmin.';
  }
  return null;
}
