/** The five heart-rate zones of the user, as Garmin sets them: the floor of each, in bpm. */
export type HeartRateZones = {
  floors: [number, number, number, number, number];
  /** The maximum heart rate the zones are worked out from. */
  maxHr: number | null;
};

/** Why the last sync stopped. */
export type SyncReason = 'ok' | 'offline' | 'refused' | 'limited' | 'unexpected';

/** The validities Garmin Connect offers for a personal API key, in days (mockup 270). */
export const KEY_VALIDITIES = [30, 90, 180, 365] as const;
export type KeyValidity = (typeof KEY_VALIDITIES)[number];

/** An activity as read from the activity list: the columns of `garmin_activities` it fills. */
export type ActivityRow = {
  id: string;
  typeKey: string | null;
  startedAt: number;
  endedAt: number;
  durationSeconds: number | null;
  calories: number | null;
  bmrCalories: number | null;
  averageHr: number | null;
  maxHr: number | null;
  zone1Seconds: number | null;
  zone2Seconds: number | null;
  zone3Seconds: number | null;
  zone4Seconds: number | null;
  zone5Seconds: number | null;
  aerobicEffect10: number | null;
  anaerobicEffect10: number | null;
  trainingLoad: number | null;
  bodyBatteryChange: number | null;
};

/** A day of the daily summaries: the columns of `garmin_days` it fills. */
export type DayRow = {
  date: string;
  caloriesTotal: number | null;
  caloriesActive: number | null;
  caloriesResting: number | null;
  steps: number | null;
  restingHr: number | null;
  minHr: number | null;
  maxHr: number | null;
  bodyBatteryHigh: number | null;
  bodyBatteryLow: number | null;
  bodyBatteryLatest: number | null;
  bodyBatteryCharged: number | null;
  bodyBatteryDrained: number | null;
};

/** The HRV of the night before a day: more columns of `garmin_days`. */
export type HrvRow = {
  date: string;
  hrvLastNight: number | null;
  hrvWeeklyAvg: number | null;
  hrvBalancedLow: number | null;
  hrvBalancedUpper: number | null;
  hrvStatus: string | null;
};

/** A night of sleep, under the day it ends: the columns of `garmin_nights` the summary fills. */
export type NightRow = {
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
  deepIdealLow: number | null;
  deepIdealHigh: number | null;
  lightIdealLow: number | null;
  lightIdealHigh: number | null;
  remIdealLow: number | null;
  remIdealHigh: number | null;
  avgHr: number | null;
  awakeCount: number | null;
  respirationAvg: number | null;
  respirationLow: number | null;
  respirationHigh: number | null;
  sleepNeedMinutes: number | null;
};

/** A reading taken at a time (epoch ms): a heart rate or a Body Battery level. */
export type Reading = [at: number, value: number];

/** The Body Battery readings of one day. */
export type BodyBatteryDay = { date: string; readings: Reading[] };
