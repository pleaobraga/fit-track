import {
  activitiesBetween,
  daysBetween,
  nightsBetween,
  trainedDaysBetween,
  watchDataStart,
} from '@/db/repositories/garminQueries';
import type { Db } from '@/db/types';
import { formatTime, todayIsoDate } from '@/domain/dates';
import {
  averageOfDays,
  bandWord,
  historyDay,
  periodAverageLabel,
  periodDates,
  PERIODS,
  seriesOn,
  type HistoryMetric,
  type PeriodKey,
} from '@/domain/garmin/history';
import { sleepDuration } from '@/domain/garmin/sleep';
import { groupThousands } from '@/domain/garmin/text';
import { workoutShortTitle } from '@/domain/workouts/titles';

export type HistoryFigure = { label: string; value: string; unit: string };

export type HistoryRow = {
  date: string;
  day: string;
  value: string;
  unit: string;
  note: string | null;
  /** The note in the caution colour: a value out of its normal band. */
  noteCaution: boolean;
  trained: boolean;
  /** Where a tap goes: a workout's analysis or a night. */
  workoutId: string | null;
  night: boolean;
};

export type HistoryData = {
  today: string;
  dates: string[];
  /** The chart's value of each day (hours for sleep and recovery). */
  values: (number | null)[];
  trained: boolean[];
  /** The normal band, drawn behind the line (HRV only). */
  band: { low: number; high: number } | null;
  /** Active and resting calories of each day (calories only). */
  stacks: { active: number; resting: number }[] | null;
  first: HistoryFigure | null;
  second: HistoryFigure | null;
  /** Newest first. */
  rows: HistoryRow[];
};

const UNITS: Record<HistoryMetric, string> = {
  recovery: 'h',
  'body-battery': '',
  hrv: 'ms',
  resting: 'bpm',
  sleep: '',
  calories: 'kcal',
};

function rounded(value: number): string {
  return groupThousands(Math.round(value));
}

export function getHistory(
  db: Db,
  metric: HistoryMetric,
  period: PeriodKey,
  now: number,
): HistoryData {
  const today = todayIsoDate(new Date(now));
  const days = PERIODS.find((item) => item.value === period)?.days ?? 30;
  const dates = periodDates(today, days, watchDataStart(db));
  const from = dates[0] ?? today;
  const trainedSet = trainedDaysBetween(db, from, today);
  const trained = dates.map((date) => trainedSet.has(date));
  const unit = UNITS[metric];
  const base = { today, dates, trained, band: null, stacks: null };

  const plain = (values: Map<string, number | null>, firstLabel: string): HistoryData => {
    const series = seriesOn(dates, values);
    const current = values.get(today) ?? null;
    const average = averageOfDays(series);
    return {
      ...base,
      values: series,
      first: current === null ? null : { label: firstLabel, value: rounded(current), unit },
      second:
        average === null
          ? null
          : { label: periodAverageLabel(period), value: rounded(average), unit },
      rows: [...dates]
        .reverse()
        .filter((date) => values.get(date) != null)
        .map((date) => ({
          date,
          day: historyDay(date, today),
          value: rounded(values.get(date) ?? 0),
          unit,
          note: null,
          noteCaution: false,
          trained: trainedSet.has(date),
          workoutId: null,
          night: false,
        })),
    };
  };

  if (metric === 'body-battery' || metric === 'resting' || metric === 'hrv') {
    const rows = daysBetween(db, from, today);
    if (metric !== 'hrv') {
      const key = metric === 'body-battery' ? 'bodyBatteryHigh' : 'restingHr';
      return plain(new Map(rows.map((row) => [row.date, row[key]])), 'Hoje');
    }
    const data = plain(new Map(rows.map((row) => [row.date, row.hrvLastNight])), 'Esta noite');
    const byDate = new Map(rows.map((row) => [row.date, row]));
    const banded = [...rows]
      .reverse()
      .find((row) => row.hrvBalancedLow !== null && row.hrvBalancedUpper !== null);
    return {
      ...data,
      band:
        banded === undefined
          ? null
          : { low: banded.hrvBalancedLow ?? 0, high: banded.hrvBalancedUpper ?? 0 },
      rows: data.rows.map((row) => {
        const day = byDate.get(row.date);
        const word =
          day?.hrvLastNight == null
            ? null
            : bandWord(day.hrvLastNight, day.hrvBalancedLow, day.hrvBalancedUpper);
        return {
          ...row,
          night: false,
          note: word,
          noteCaution: word !== null && word !== 'no normal',
        };
      }),
    };
  }

  if (metric === 'sleep') {
    const nights = nightsBetween(db, from, today);
    const hours = new Map(
      nights.map((night) => [
        night.date,
        night.sleepSeconds === null ? null : night.sleepSeconds / 3600,
      ]),
    );
    const series = seriesOn(dates, hours);
    const tonight = nights.find((night) => night.date === today);
    const average = averageOfDays(series);
    return {
      ...base,
      values: series,
      first:
        tonight?.sleepSeconds == null
          ? null
          : { label: 'Esta noite', value: sleepDuration(tonight.sleepSeconds), unit: '' },
      second:
        average === null
          ? null
          : { label: periodAverageLabel(period), value: sleepDuration(average * 3600), unit: '' },
      rows: [...nights]
        .reverse()
        .filter((night) => night.sleepSeconds !== null)
        .map((night) => ({
          date: night.date,
          day: historyDay(night.date, today),
          value: sleepDuration(night.sleepSeconds ?? 0),
          unit: '',
          note: night.score === null ? null : `nota ${night.score}`,
          noteCaution: false,
          trained: trainedSet.has(night.date),
          workoutId: null,
          night: true,
        })),
    };
  }

  if (metric === 'calories') {
    const rows = daysBetween(db, from, today);
    const byDate = new Map(rows.map((row) => [row.date, row]));
    const totals = seriesOn(dates, new Map(rows.map((row) => [row.date, row.caloriesTotal])));
    const ended = dates.map((date, index) => (date === today ? null : (totals[index] ?? null)));
    const average = averageOfDays(ended);
    const trainedAverage = averageOfDays(
      ended.map((value, index) => (trained[index] ? value : null)),
    );
    return {
      ...base,
      values: totals,
      stacks: dates.map((date) => ({
        active: byDate.get(date)?.caloriesActive ?? 0,
        resting: byDate.get(date)?.caloriesResting ?? 0,
      })),
      first: average === null ? null : { label: 'Média por dia', value: rounded(average), unit },
      second:
        trainedAverage === null
          ? null
          : { label: 'Dias de treino', value: rounded(trainedAverage), unit },
      rows: [...rows]
        .reverse()
        .filter((row) => row.caloriesTotal !== null)
        .map((row) => ({
          date: row.date,
          day: historyDay(row.date, today, true),
          value: rounded(row.caloriesTotal ?? 0),
          unit,
          note:
            row.date === today
              ? row.lastReadingAt === null
                ? null
                : `até ${formatTime(row.lastReadingAt)}`
              : row.caloriesActive === null
                ? null
                : `${groupThousands(row.caloriesActive)} ativas`,
          noteCaution: false,
          trained: trainedSet.has(row.date),
          workoutId: null,
          night: false,
        })),
    };
  }

  // recovery: the hours the watch asked, per workout with the watch.
  const activities = activitiesBetween(db, from, today).filter(
    (activity) => activity.workout !== null && (activity.recoveryMinutes ?? 0) > 0,
  );
  const hours = new Map<string, number | null>();
  for (const activity of [...activities].reverse()) {
    if (activity.workout) hours.set(activity.workout.date, (activity.recoveryMinutes ?? 0) / 60);
  }
  const series = seriesOn(dates, hours);
  const last = activities[0];
  const average = averageOfDays(series);
  return {
    ...base,
    values: series,
    first:
      last === undefined
        ? null
        : { label: 'Último treino', value: rounded((last.recoveryMinutes ?? 0) / 60), unit },
    second:
      average === null
        ? null
        : { label: periodAverageLabel(period), value: rounded(average), unit },
    rows: activities.flatMap((activity) =>
      activity.workout === null
        ? []
        : [
            {
              date: activity.workout.date,
              day: historyDay(activity.workout.date, today),
              value: rounded((activity.recoveryMinutes ?? 0) / 60),
              unit,
              note: workoutShortTitle(activity.workout),
              noteCaution: false,
              trained: true,
              workoutId: activity.workout.id,
              night: false,
            },
          ],
    ),
  };
}
