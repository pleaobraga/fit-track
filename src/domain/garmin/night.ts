import { formatTime } from '@/domain/dates';
import { addDays, shortWeekday } from '@/domain/planning/calendar';

import { sleepDuration } from './sleep';

/** "Noite de qua para qui": a night is counted on the day it ends. */
export function nightTitle(date: string): string {
  return `Noite de ${shortWeekday(addDays(date, -1))} para ${shortWeekday(date)}`;
}

/** The share of a stage in whole per cent. */
export function sharePercent(seconds: number, totalSeconds: number): number {
  return totalSeconds <= 0 ? 0 : Math.round((seconds / totalSeconds) * 100);
}

/** True inside Garmin's ideal range (edges inside); null without a range. */
export function inIdeal(percent: number, low: number | null, high: number | null): boolean | null {
  if (low === null || high === null) return null;
  return percent >= low && percent <= high;
}

/** "ideal 16–33%"; null without a range. */
export function idealText(low: number | null, high: number | null): string | null {
  return low === null || high === null ? null : `ideal ${low}–${high}%`;
}

/** "faltou 58 min" when he slept less than Garmin asked; null otherwise. */
export function missedText(sleepSeconds: number | null, needMinutes: number | null): string | null {
  if (sleepSeconds === null || needMinutes === null) return null;
  const missing = needMinutes * 60 - sleepSeconds;
  return missing >= 60 ? `faltou ${sleepDuration(missing)}` : null;
}

/** "+52", "−8" or "0": what the night gave the Body Battery. */
export function batteryGain(start: number, end: number): string {
  const gain = end - start;
  if (gain > 0) return `+${gain}`;
  if (gain < 0) return `−${-gain}`;
  return '0';
}

/** "de 19 a 71". */
export function fromToText(low: number, high: number): string {
  return `de ${low} a ${high}`;
}

/** "Treino do dia: Ficha A, 07:10"; without the time when it is not known. */
export function dayWorkoutText(title: string, startedAt: number, timesKnown: boolean): string {
  return timesKnown
    ? `Treino do dia: ${title}, ${formatTime(startedAt)}`
    : `Treino do dia: ${title}`;
}

/** The sentence of a night with no score (mockup 267 Tela 4). */
export function noScoreText(sleepSeconds: number): string {
  return `Noite de ${sleepDuration(sleepSeconds)}, sem nota: o relógio não mediu as fases. Só a duração e o batimento.`;
}
