import { addDays, shortWeekday } from '@/domain/planning/calendar';

/** The night fields the sleep section reads (a stored night has them all). */
export type SleepNight = {
  date: string;
  startedAt: number | null;
  endedAt: number | null;
  sleepSeconds: number | null;
  deepSeconds: number | null;
  lightSeconds: number | null;
  remSeconds: number | null;
  awakeSeconds: number | null;
  score: number | null;
  scoreKey: string | null;
};

/** "7 h 12", "1 h 05", "7 h", or "20 min" under an hour. */
export function sleepDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

const SCORE_WORDS: Record<string, string> = {
  EXCELLENT: 'excelente',
  GOOD: 'boa',
  FAIR: 'razoável',
  POOR: 'ruim',
};

/** Garmin's word for the score, in Portuguese; nothing for a word it did not use before. */
export function scoreWord(scoreKey: string | null): string | null {
  return scoreKey === null ? null : (SCORE_WORDS[scoreKey] ?? null);
}

/** The colour step of a score, as drawn: 80 and up, 60 to 79, under 60. */
export type ScoreLevel = 'good' | 'fair' | 'poor';

export function scoreLevel(score: number): ScoreLevel {
  if (score >= 80) return 'good';
  if (score >= 60) return 'fair';
  return 'poor';
}

export type Stage = 'deep' | 'light' | 'rem' | 'awake';
export const STAGES: Stage[] = ['deep', 'light', 'rem', 'awake'];

/** The four totals of a night, in the strip's order; empty when the night has none. */
export function stagesOf(night: SleepNight): { stage: Stage; seconds: number }[] {
  const parts = [
    { stage: 'deep' as const, seconds: night.deepSeconds ?? 0 },
    { stage: 'light' as const, seconds: night.lightSeconds ?? 0 },
    { stage: 'rem' as const, seconds: night.remSeconds ?? 0 },
    { stage: 'awake' as const, seconds: night.awakeSeconds ?? 0 },
  ];
  return parts.some((part) => part.seconds > 0) ? parts : [];
}

/** The share of each stage in the strip, adding up to 1. */
export function stageShares(stages: { stage: Stage; seconds: number }[]): number[] {
  const total = stages.reduce((sum, part) => sum + part.seconds, 0);
  return total === 0 ? [] : stages.map((part) => part.seconds / total);
}

export type NightBar = {
  date: string;
  weekday: string;
  /** Hours slept, or null with no night stored. */
  hours: number | null;
  score: number | null;
  trained: boolean;
  isToday: boolean;
};

/** The seven small bars ending today, oldest first: one per day, with or without a night. */
export function sevenNights(
  nights: SleepNight[],
  trainedDays: Set<string>,
  today: string,
): NightBar[] {
  const byDate = new Map(nights.map((night) => [night.date, night]));
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index - 6);
    const night = byDate.get(date);
    return {
      date,
      weekday: shortWeekday(date),
      hours: night?.sleepSeconds ? night.sleepSeconds / 3600 : null,
      score: night?.score ?? null,
      trained: trainedDays.has(date),
      isToday: date === today,
    };
  });
}
