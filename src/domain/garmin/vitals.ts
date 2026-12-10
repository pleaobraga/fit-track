/** The day fields the three tiles read (a stored day has them all). */
export type VitalsDay = {
  date: string;
  bodyBatteryLatest: number | null;
  hrvLastNight: number | null;
  restingHr: number | null;
  lastReadingAt: number | null;
};

export type Vital = {
  value: number;
  /** The values of the window's days that have one, oldest first, for the small line. */
  series: number[];
  /** The value against the average of the series, rounded: 0 is "na média". */
  diff: number;
};

export type Vitals = {
  /** The day the tiles show: today, or the last day the watch sent. */
  day: string;
  /** True when that day is not today (the notice "Dados de ontem, 22:10…"). */
  late: boolean;
  /** The time of that day's last reading, for the notice. */
  readingAt: number | null;
  bodyBattery: Vital | null;
  hrv: Vital | null;
  restingHr: Vital | null;
};

type Key = 'bodyBatteryLatest' | 'hrvLastNight' | 'restingHr';

function vitalOf(days: VitalsDay[], shown: VitalsDay, key: Key): Vital | null {
  const value = shown[key];
  if (value === null) return null;
  const series = days
    .filter((day) => day.date <= shown.date)
    .map((day) => day[key])
    .filter((item): item is number => item !== null);
  const average = series.reduce((sum, item) => sum + item, 0) / series.length;
  const diff = Math.round(value - average);
  return { value, series, diff: Object.is(diff, -0) ? 0 : diff };
}

/** A day the watch has sent readings for. */
function hasReadings(day: VitalsDay): boolean {
  return day.lastReadingAt !== null || day.bodyBatteryLatest !== null;
}

/**
 * The three tiles under the recovery, over the last 7 days ending today (oldest first). When today
 * has no reading yet, they show the last day that has.
 */
export function vitalsOf(days: VitalsDay[], today: string): Vitals | null {
  const sent = days.filter((day) => day.date <= today);
  const todayRow = sent.find((day) => day.date === today);
  const shown =
    todayRow !== undefined && hasReadings(todayRow)
      ? todayRow
      : ([...sent].reverse().find(hasReadings) ?? todayRow);
  if (shown === undefined) return null;
  const vitals: Vitals = {
    day: shown.date,
    late: shown.date !== today,
    readingAt: shown.lastReadingAt,
    bodyBattery: vitalOf(sent, shown, 'bodyBatteryLatest'),
    hrv: vitalOf(sent, shown, 'hrvLastNight'),
    restingHr: vitalOf(sent, shown, 'restingHr'),
  };
  if (vitals.bodyBattery === null && vitals.hrv === null && vitals.restingHr === null) return null;
  return vitals;
}

/** "▲ 9 da média" without the triangle, which is drawn: the words beside it. */
export function diffWords(diff: number): string {
  return diff === 0 ? 'na média' : `${Math.abs(diff)} da média`;
}
