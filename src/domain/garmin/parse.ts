import type {
  ActivityRow,
  BodyBatteryDay,
  DayRow,
  HeartRateZones,
  HrvRow,
  NightRow,
  Reading,
} from './types';

/*
 * Reading the answers of Garmin's personal API. Each function takes whatever came (`unknown`)
 * and gives rows or nothing: a number that is not finite is null, a time or a count below zero
 * is null, a wrong container gives an empty list, and nothing throws. The API is young and may
 * change under the app.
 */

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function at(value: unknown, ...path: string[]): unknown {
  let current = value;
  for (const key of path) {
    if (!isObject(current)) return undefined;
    current = current[key];
  }
  return current;
}

/** A finite number, or null. */
function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** A finite number at or above zero, rounded to an integer, or null. */
function count(value: unknown): number | null {
  const n = num(value);
  return n === null || n < 0 ? null : Math.round(n);
}

/** A signed integer (a change), or null. */
function int(value: unknown): number | null {
  const n = num(value);
  return n === null ? null : Math.round(n);
}

/** A number times ten as an integer (a training effect of 3.4 is 34), or null. */
function tenths(value: unknown): number | null {
  const n = num(value);
  return n === null || n < 0 ? null : Math.round(n * 10);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function day(value: unknown): string | null {
  return typeof value === 'string' && DAY.test(value) ? value : null;
}

function id(value: unknown): string | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value);
  if (typeof value === 'string' && /^\d+$/.test(value)) return value;
  return null;
}

/** The activity list (`/activitylist-service/activities/search/activities`). */
export function parseActivities(json: unknown): ActivityRow[] {
  const rows: ActivityRow[] = [];
  for (const item of list(json)) {
    const activityId = id(at(item, 'activityId'));
    const startedAt = count(at(item, 'beginTimestamp'));
    if (activityId === null || startedAt === null) continue;
    const duration = num(at(item, 'duration'));
    const elapsed = num(at(item, 'elapsedDuration'));
    const length = elapsed !== null && elapsed >= 0 ? elapsed : duration;
    rows.push({
      id: activityId,
      typeKey: text(at(item, 'activityType', 'typeKey')),
      startedAt,
      endedAt: startedAt + Math.round(Math.max(0, length ?? 0) * 1000),
      durationSeconds: count(duration),
      calories: count(at(item, 'calories')),
      bmrCalories: count(at(item, 'bmrCalories')),
      averageHr: count(at(item, 'averageHR')),
      maxHr: count(at(item, 'maxHR')),
      zone1Seconds: count(at(item, 'hrTimeInZone_1')),
      zone2Seconds: count(at(item, 'hrTimeInZone_2')),
      zone3Seconds: count(at(item, 'hrTimeInZone_3')),
      zone4Seconds: count(at(item, 'hrTimeInZone_4')),
      zone5Seconds: count(at(item, 'hrTimeInZone_5')),
      aerobicEffect10: tenths(at(item, 'aerobicTrainingEffect')),
      anaerobicEffect10: tenths(at(item, 'anaerobicTrainingEffect')),
      trainingLoad: count(at(item, 'activityTrainingLoad')),
      bodyBatteryChange: int(at(item, 'differenceBodyBattery')),
    });
  }
  return rows;
}

/** The daily summaries (`/usersummary-service/v2/dailysummaries`). */
export function parseDays(json: unknown): DayRow[] {
  const rows: DayRow[] = [];
  for (const item of list(at(json, 'data'))) {
    const date = day(at(item, 'calendarDate'));
    if (date === null) continue;
    rows.push({
      date,
      caloriesTotal: count(at(item, 'calories', 'burnedTotal')),
      caloriesActive: count(at(item, 'calories', 'burnedActive')),
      caloriesResting: count(at(item, 'calories', 'burnedResting')),
      // The real answer nests it: `movement.steps.value` (the specification draws a number).
      steps: count(at(item, 'movement', 'steps', 'value')) ?? count(at(item, 'movement', 'steps')),
      restingHr: count(at(item, 'heartRate', 'restingValue')),
      minHr: count(at(item, 'heartRate', 'minValue')),
      maxHr: count(at(item, 'heartRate', 'maxValue')),
      bodyBatteryHigh: count(at(item, 'bodyBattery', 'maxValue')),
      bodyBatteryLow: count(at(item, 'bodyBattery', 'minValue')),
      bodyBatteryLatest: count(at(item, 'bodyBattery', 'latestValue')),
      bodyBatteryCharged: count(at(item, 'bodyBattery', 'chargedValue')),
      bodyBatteryDrained: count(at(item, 'bodyBattery', 'drainedValue')),
    });
  }
  return rows;
}

/** The sleep summaries (`/sleep-service/sleep/dailySleepSummariesByDate`). Naps are not read. */
export function parseNights(json: unknown): NightRow[] {
  const rows: NightRow[] = [];
  for (const item of list(json)) {
    const date = day(at(item, 'calendarDate'));
    if (date === null) continue;
    const stage = (name: string, end: 'optimalStart' | 'optimalEnd') =>
      count(at(item, 'sleepScores', name, end));
    const need = count(at(item, 'sleepNeed', 'actual'));
    rows.push({
      date,
      startedAt: count(at(item, 'sleepStartTimestampGMT')),
      endedAt: count(at(item, 'sleepEndTimestampGMT')),
      sleepSeconds: count(at(item, 'sleepTimeSeconds')),
      deepSeconds: count(at(item, 'deepSleepSeconds')),
      lightSeconds: count(at(item, 'lightSleepSeconds')),
      remSeconds: count(at(item, 'remSleepSeconds')),
      awakeSeconds: count(at(item, 'awakeSleepSeconds')),
      score: count(at(item, 'sleepScores', 'overall', 'value')),
      scoreKey: text(at(item, 'sleepScores', 'overall', 'qualifierKey')),
      deepIdealLow: stage('deepPercentage', 'optimalStart'),
      deepIdealHigh: stage('deepPercentage', 'optimalEnd'),
      lightIdealLow: stage('lightPercentage', 'optimalStart'),
      lightIdealHigh: stage('lightPercentage', 'optimalEnd'),
      remIdealLow: stage('remPercentage', 'optimalStart'),
      remIdealHigh: stage('remPercentage', 'optimalEnd'),
      avgHr: count(at(item, 'avgHeartRate')),
      awakeCount: count(at(item, 'awakeCount')),
      respirationAvg: count(at(item, 'averageRespirationValue')),
      respirationLow: count(at(item, 'lowestRespirationValue')),
      respirationHigh: count(at(item, 'highestRespirationValue')),
      sleepNeedMinutes: need,
    });
  }
  return rows;
}

/** The HRV summaries (`/hrv-service/hrv/daily/{from}/{to}`). */
export function parseHrv(json: unknown): HrvRow[] {
  const rows: HrvRow[] = [];
  for (const item of list(at(json, 'hrvSummaries'))) {
    const date = day(at(item, 'calendarDate'));
    if (date === null) continue;
    rows.push({
      date,
      hrvLastNight: count(at(item, 'lastNightAvg')),
      hrvWeeklyAvg: count(at(item, 'weeklyAvg')),
      hrvBalancedLow: count(at(item, 'baseline', 'balancedLow')),
      hrvBalancedUpper: count(at(item, 'baseline', 'balancedUpper')),
      hrvStatus: text(at(item, 'status')),
    });
  }
  return rows;
}

/** Pairs [time, value] with a time at or above zero and a value; anything else is skipped. */
function readings(value: unknown): Reading[] {
  const pairs: Reading[] = [];
  for (const pair of list(value)) {
    if (!Array.isArray(pair)) continue;
    const time = count(pair[0]);
    const reading = count(pair[1]);
    if (time === null || reading === null) continue;
    pairs.push([time, reading]);
  }
  return pairs.sort((a, b) => a[0] - b[0]);
}

/** The Body Battery reports (`/wellness-service/wellness/bodyBattery/reports/daily`). */
export function parseBodyBattery(json: unknown): BodyBatteryDay[] {
  const days: BodyBatteryDay[] = [];
  for (const item of list(json)) {
    const date = day(at(item, 'date'));
    if (date === null) continue;
    days.push({ date, readings: readings(at(item, 'bodyBatteryValuesArray')) });
  }
  return days;
}

/** The time of the last reading of a day, or null. */
export function lastReadingAt(day: BodyBatteryDay): number | null {
  return day.readings.at(-1)?.[0] ?? null;
}

/**
 * The Body Battery when a night began and when it ended: the reading nearest each end, within
 * 30 minutes of it. Either may be null.
 */
export function batteryAcross(
  readingsOfNight: Reading[],
  from: number,
  to: number,
): { start: number | null; end: number | null } {
  const NEAR = 30 * 60_000;
  const nearest = (time: number): number | null => {
    let best: Reading | null = null;
    for (const reading of readingsOfNight) {
      const gap = Math.abs(reading[0] - time);
      if (gap <= NEAR && (best === null || gap < Math.abs(best[0] - time))) best = reading;
    }
    return best?.[1] ?? null;
  };
  return { start: nearest(from), end: nearest(to) };
}

/** The heart rate of a day (`/wellness-service/wellness/dailyHeartRate`), as pairs. */
export function parseDailyHeartRate(json: unknown): Reading[] {
  return readings(at(json, 'heartRateValues')).filter(([, beats]) => beats > 0);
}

/** The five zone floors and the maximum heart rate (`/biometric-service/heartRateZones/v2`). */
export function parseZones(json: unknown): HeartRateZones | null {
  const entries = list(json);
  const entry = entries.find((item) => at(item, 'sport') === 'DEFAULT') ?? entries[0];
  const floors = [1, 2, 3, 4, 5].map((n) => count(at(entry, `zone${n}Floor`)));
  if (floors.some((floor) => floor === null)) return null;
  const ordered = floors as number[];
  for (let i = 1; i < ordered.length; i += 1) {
    if ((ordered[i] ?? 0) <= (ordered[i - 1] ?? 0)) return null;
  }
  return {
    floors: ordered as HeartRateZones['floors'],
    maxHr: count(at(entry, 'maxHeartRateUsed')),
  };
}
