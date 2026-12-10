import { formatIsoDayMonth, parseIsoDate, weekdayName } from '@/domain/dates';
import { addDays, shortWeekday } from '@/domain/planning/calendar';

export type CaloriesDay = {
  date: string;
  caloriesTotal: number | null;
  caloriesActive: number | null;
  caloriesResting: number | null;
};

export type CaloriesRow = {
  date: string;
  /** "hoje", or the short weekday. */
  label: string;
  total: number | null;
  active: number;
  resting: number;
  trained: boolean;
  isToday: boolean;
};

export type Average = { value: number; days: number };

export type WeekCalories = {
  /** One row per day, today first. */
  rows: CaloriesRow[];
  /** The average of the days with data, today left out (it has not ended). */
  average: Average | null;
  training: Average | null;
  resting: Average | null;
};

function averageOf(rows: CaloriesRow[]): Average | null {
  const totals = rows.map((row) => row.total).filter((total): total is number => total !== null);
  if (totals.length === 0) return null;
  return {
    value: Math.round(totals.reduce((sum, total) => sum + total, 0) / totals.length),
    days: totals.length,
  };
}

/** The last 7 days ending today, and their averages (mockup 262 Tela 3). */
export function weekCalories(
  days: CaloriesDay[],
  trainedDays: Set<string>,
  today: string,
): WeekCalories {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const rows = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, -index);
    const day = byDate.get(date);
    return {
      date,
      label: date === today ? 'hoje' : shortWeekday(date),
      total: day?.caloriesTotal ?? null,
      active: day?.caloriesActive ?? 0,
      resting: day?.caloriesResting ?? 0,
      trained: trainedDays.has(date),
      isToday: date === today,
    };
  });
  const ended = rows.filter((row) => !row.isToday);
  return {
    rows,
    average: averageOf(ended),
    training: averageOf(ended.filter((row) => row.trained)),
    resting: averageOf(ended.filter((row) => !row.trained)),
  };
}

/** "Média de 6 dias", "Média de 1 dia". */
export function averageLabel(days: number): string {
  return `Média de ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

/** "5 dias", "1 dia". */
export function daysCount(days: number): string {
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

/** The row of a day the watch sent nothing for. */
export function noDataText(date: string, today: string): string {
  if (date === today) return 'Sem dados hoje ainda.';
  const name = weekdayName(parseIsoDate(date));
  const article = name === 'sábado' || name === 'domingo' ? 'no' : 'na';
  return `Sem dados ${article} ${name}, ${formatIsoDayMonth(date)}: o relógio não foi usado. As médias contam só os dias com dados.`;
}

export const NO_COMPARISON =
  'A comparação entre dias de treino e dias sem treino aparece quando os últimos 7 dias têm pelo menos 1 dia de cada.';
