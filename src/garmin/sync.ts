import {
  activitiesWaitingForFile,
  closeNightsWithoutTimes,
  markActivityFile,
  nightsWaitingForHeartRate,
  relink,
  saveActivityFile,
  saveNightBattery,
  saveNightHeartRate,
  upsertActivities,
  upsertDays,
  upsertHrv,
  upsertLastReadings,
  upsertNights,
} from '@/db/repositories/garmin';
import { dayStartMs, firstWorkoutDate } from '@/db/repositories/garminQueries';
import { getGarminState, updateGarminState } from '@/db/repositories/garminState';
import type { Db } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import {
  heartRateOf,
  readFit,
  recoveryMinutesOf,
  setMarksOf,
  unzipActivity,
  WANTED_MESSAGES,
} from '@/domain/garmin/fit';
import { encodeSamples, NIGHT_STEP_SECONDS } from '@/domain/garmin/heartRate';
import {
  batteryAcross,
  lastReadingAt,
  parseActivities,
  parseBodyBattery,
  parseDailyHeartRate,
  parseDays,
  parseHrv,
  parseNights,
  parseZones,
} from '@/domain/garmin/parse';
import { AGAIN_DAYS, rangesToFetch, windows, type DayRange } from '@/domain/garmin/syncPlan';
import { addDays } from '@/domain/planning/calendar';
import type { Reading, SyncReason } from '@/domain/garmin/types';

import type { Failure, GarminSession, Result } from './client';
import { notifyGarminChanged } from './garminEvents';

/*
 * One sync: the access, the summaries window by window, the links, then the workout files and
 * the nights' heart rate, newest first. Each answer is stored before the next request. The first
 * failure stops the job; what was stored stays and the next sync asks for what is still missing.
 * Nothing here starts by itself: `requestSync` is called only from the user's tap or the one try
 * a day of the Saúde tab.
 */

export const ACTIVITY_PAGE = 99;

type Opener = { openSession(key: string): Promise<Result<GarminSession>> };

class Stop extends Error {
  constructor(readonly reason: Failure) {
    super(reason);
  }
}

/** Thrown when the sync was cancelled ("Desligar do Garmin", a new key) while a request was out. */
class Cancelled extends Error {
  constructor() {
    super('cancelled');
  }
}

export type SyncOptions = {
  now?: () => number;
  /** False once the sync was cancelled: no request starts and no answer is used after that. */
  alive?: () => boolean;
  /** An access already open (the one that checked a new key): no token is asked again. */
  session?: GarminSession;
  /** Told of an error that is not Garmin's (the database, a bug); the sync ends as unexpected. */
  onError?: (error: unknown) => void;
};

/**
 * The session with a check around every request: once the sync is cancelled none starts, and the
 * answer of one already out is thrown away before anything could store it.
 */
function guarded(session: GarminSession, alive: () => boolean): GarminSession {
  const check = () => {
    if (!alive()) throw new Cancelled();
  };
  return {
    async getJson(path, params) {
      check();
      const result = await session.getJson(path, params);
      check();
      return result;
    },
    async getBytes(path) {
      check();
      const result = await session.getBytes(path);
      check();
      return result;
    },
  };
}

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Stop(result.reason);
  return result.value;
}

async function fetchSummaries(db: Db, session: GarminSession, range: DayRange): Promise<void> {
  for (const window of windows(range)) {
    const dates = { startDate: window.from, endDate: window.to };
    for (let start = 0; ; start += ACTIVITY_PAGE) {
      const page = value(
        await session.getJson('/activitylist-service/activities/search/activities', {
          start,
          limit: ACTIVITY_PAGE,
          ...dates,
        }),
      );
      const rows = parseActivities(page);
      upsertActivities(db, rows);
      if (!Array.isArray(page) || page.length < ACTIVITY_PAGE) break;
    }
    upsertDays(
      db,
      parseDays(value(await session.getJson('/usersummary-service/v2/dailysummaries', dates))),
    );
    const nights = parseNights(
      value(await session.getJson('/sleep-service/sleep/dailySleepSummariesByDate', dates)),
    );
    upsertNights(db, nights);
    upsertHrv(
      db,
      parseHrv(value(await session.getJson(`/hrv-service/hrv/daily/${window.from}/${window.to}`))),
    );
    const battery = parseBodyBattery(
      value(await session.getJson('/wellness-service/wellness/bodyBattery/reports/daily', dates)),
    );
    upsertLastReadings(
      db,
      battery.map((day) => ({ date: day.date, lastReadingAt: lastReadingAt(day) })),
    );
    const readings = battery.flatMap((day) => day.readings);
    for (const night of nights) {
      if (night.startedAt === null || night.endedAt === null) continue;
      saveNightBattery(db, night.date, batteryAcross(readings, night.startedAt, night.endedAt));
    }
  }
}

async function fetchFiles(
  db: Db,
  session: GarminSession,
  fromMs: number,
  againFromMs: number,
): Promise<void> {
  for (const { id } of activitiesWaitingForFile(db, fromMs, againFromMs)) {
    const zip = value(await session.getBytes(`/download-service/files/activity/${id}`));
    const fit = zip === null ? null : unzipActivity(zip);
    if (fit === null) {
      markActivityFile(db, id, 'none');
      continue;
    }
    const messages = readFit(fit, WANTED_MESSAGES);
    const pairs = heartRateOf(messages);
    const startedAt = pairs[0]?.[0] ?? null;
    saveActivityFile(db, id, {
      hrStartedAt: startedAt,
      hrSamples: startedAt === null ? null : encodeSamples(pairs, startedAt, 1),
      setMarks: setMarksOf(messages),
      recoveryMinutes: recoveryMinutesOf(messages),
    });
  }
}

async function fetchNightHeartRates(
  db: Db,
  session: GarminSession,
  fromDate: string,
  againFromDate: string,
): Promise<void> {
  closeNightsWithoutTimes(db);
  const byDate = new Map<string, Reading[]>();
  const dayReadings = async (date: string): Promise<Reading[]> => {
    const known = byDate.get(date);
    if (known) return known;
    const readings = parseDailyHeartRate(
      value(await session.getJson('/wellness-service/wellness/dailyHeartRate', { date })),
    );
    byDate.set(date, readings);
    return readings;
  };
  for (const night of nightsWaitingForHeartRate(db, fromDate, againFromDate)) {
    const days = [
      ...new Set([todayIsoDate(new Date(night.startedAt)), todayIsoDate(new Date(night.endedAt))]),
    ];
    const readings: Reading[] = [];
    for (const date of days) readings.push(...(await dayReadings(date)));
    const inside = readings
      .filter(([time]) => time >= night.startedAt && time <= night.endedAt)
      .sort((a, b) => a[0] - b[0]);
    saveNightHeartRate(
      db,
      night.date,
      inside.length === 0
        ? null
        : {
            hrStartedAt: night.startedAt,
            hrSamples: encodeSamples(inside, night.startedAt, NIGHT_STEP_SECONDS),
          },
    );
  }
}

/** Runs one sync with the key; gives why it ended, or null when it was cancelled. */
export async function sync(
  db: Db,
  key: string,
  client: Opener,
  options: SyncOptions = {},
): Promise<SyncReason | null> {
  const now = options.now ?? Date.now;
  const alive = options.alive ?? (() => true);
  if (!alive()) return null;
  const startedAt = now();
  updateGarminState(db, { lastTryAt: startedAt });
  const state = getGarminState(db);
  const today = todayIsoDate(new Date(startedAt));
  const first = firstWorkoutDate(db);
  const start = first ?? today;
  let reason: SyncReason = 'ok';
  try {
    const opened: Result<GarminSession> = options.session
      ? { ok: true, value: options.session }
      : await client.openSession(key);
    if (!alive()) throw new Cancelled();
    const session = guarded(value(opened), alive);
    const zonesDue =
      state.zones === null ||
      state.lastOkAt === null ||
      todayIsoDate(new Date(state.lastOkAt)) !== today;
    if (zonesDue) {
      const zones = parseZones(
        value(await session.getJson('/biometric-service/heartRateZones/v2')),
      );
      if (zones !== null) updateGarminState(db, { zones });
    }
    const ranges = rangesToFetch({
      firstWorkoutDate: first,
      storedFrom: state.storedFrom,
      lastSyncDate: state.lastOkAt === null ? null : todayIsoDate(new Date(state.lastOkAt)),
      today,
    });
    for (const range of ranges) await fetchSummaries(db, session, range);
    if (state.storedFrom === null || start < state.storedFrom)
      updateGarminState(db, { storedFrom: start });
    relink(db);
    notifyGarminChanged();
    // What came empty is asked again while it is recent: the watch may send it late.
    const again = addDays(today, -AGAIN_DAYS);
    await fetchFiles(db, session, dayStartMs(start), dayStartMs(again));
    await fetchNightHeartRates(db, session, start, again);
  } catch (error) {
    if (error instanceof Cancelled) return null;
    if (error instanceof Stop) {
      reason = error.reason;
    } else {
      // Something of the app broke (the database): the sync ends, recorded, and is told.
      options.onError?.(error);
      reason = 'unexpected';
    }
  }
  updateGarminState(
    db,
    reason === 'ok' ? { lastReason: 'ok', lastOkAt: now() } : { lastReason: reason },
  );
  notifyGarminChanged();
  return reason;
}

let running: Promise<SyncReason | null> | null = null;
/** Counts the syncs started and cancelled; a sync is alive while the count is still its own. */
let generation = 0;

/**
 * Stops the running sync ("Desligar do Garmin", a new key): no request starts after this and
 * nothing more is stored; its promise gives null. A sync requested afterwards starts fresh.
 */
export function cancelSync(): void {
  generation += 1;
  if (running === null) return;
  running = null;
  notifyGarminChanged();
}

/** Whether a sync is running now. */
export function isSyncRunning(): boolean {
  return running !== null;
}

/**
 * Starts a sync when a key is stored; with no key it makes no request, writes nothing and gives
 * null. A second call while one runs gives the same promise.
 */
export function requestSync(
  db: Db,
  deps: {
    readKey: () => Promise<string | null>;
    client: Opener;
    now?: () => number;
    session?: GarminSession;
    onError?: (error: unknown) => void;
  },
): Promise<SyncReason | null> {
  if (running) return running;
  generation += 1;
  const mine = generation;
  const alive = () => generation === mine;
  const job = (async (): Promise<SyncReason | null> => {
    const key = await deps.readKey();
    if (key === null || !alive()) return null;
    return sync(db, key, deps.client, {
      now: deps.now,
      alive,
      session: deps.session,
      onError: deps.onError,
    });
  })();
  const tracked: Promise<SyncReason | null> = job.finally(() => {
    // A cancelled sync ends after a newer one may have started: it leaves that one alone.
    if (running === tracked) running = null;
    notifyGarminChanged();
  });
  running = tracked;
  notifyGarminChanged();
  return tracked;
}
