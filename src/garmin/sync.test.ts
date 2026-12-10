import { zipSync } from 'fflate';

import { activityOfWorkout, daysBetween, nightOf } from '@/db/repositories/garminQueries';
import { getGarminState } from '@/db/repositories/garminState';
import { createTestDb } from '@/db/testing/createTestDb';
import { insertWorkout } from '@/db/testing/garmin';
import * as garminRepository from '@/db/repositories/garmin';
import type { Db } from '@/db/types';
import { FIT_EPOCH_SECONDS } from '@/domain/garmin/fit';
import { FitWriter, UINT32, UINT8 } from '@/domain/garmin/testing/fitWriter';

import type { Failure, GarminSession, Result } from './client';
import { cancelSync, isSyncRunning, requestSync, sync } from './sync';

const H = 3_600_000;
/** 10/12/2026 09:00 local: "now" in these tests. */
const NOW = new Date(2026, 11, 10, 9, 0).getTime();
const WORKOUT_START = new Date(2026, 11, 9, 18, 0).getTime();

type Request = { path: string; params?: Record<string, string | number> };

function heartRateFit(from: number): Uint8Array {
  const fields = [
    { number: 253, size: 4, base: UINT32 },
    { number: 3, size: 1, base: UINT8 },
  ];
  const start = Math.floor(from / 1000) - FIT_EPOCH_SECONDS;
  return new FitWriter()
    .definition(0, 20, fields)
    .data(0, fields, [start, 100])
    .data(0, fields, [start + 1, 102])
    .build();
}

/**
 * A fake Garmin: every summary answers one item per day of the asked window; the activity list
 * answers one strength activity on 09/12 18:00; a file answers a ZIP with two heart-rate records.
 * `failAt` makes the n-th request (counting the token one) answer that failure.
 */
function fakeGarmin(
  options: {
    failAt?: { index: number; reason: Failure };
    /** The n-th request answers only once `until` resolves. */
    holdAt?: { index: number; until: Promise<void> };
    /** The activity file comes empty. */
    noFile?: boolean;
  } = {},
) {
  const requests: Request[] = [];
  let index = 0;
  const fail = <T>(): Result<T> | null => {
    index += 1;
    return options.failAt && options.failAt.index === index
      ? { ok: false, reason: options.failAt.reason }
      : null;
  };
  const hold = async () => {
    if (options.holdAt && options.holdAt.index === index) await options.holdAt.until;
  };
  const session: GarminSession = {
    async getJson(path, params) {
      requests.push({ path, params });
      const failure = fail<unknown>();
      await hold();
      if (failure) return failure;
      const from = String(params?.startDate ?? path.split('/').at(-2));
      if (path.startsWith('/activitylist-service')) {
        const inside = from <= '2026-12-09' && String(params?.endDate) >= '2026-12-09';
        return {
          ok: true,
          value: inside
            ? [
                {
                  activityId: 21000000001,
                  activityType: { typeKey: 'strength_training' },
                  beginTimestamp: WORKOUT_START,
                  duration: 3600,
                },
              ]
            : [],
        };
      }
      if (path.startsWith('/usersummary-service')) {
        return {
          ok: true,
          value: { data: [{ calendarDate: params?.endDate, calories: { burnedTotal: 2000 } }] },
        };
      }
      if (path.startsWith('/sleep-service')) {
        const end = new Date(2026, 11, 10, 6, 30).getTime();
        return {
          ok: true,
          value: [
            {
              calendarDate: '2026-12-10',
              sleepStartTimestampGMT: end - 7 * H,
              sleepEndTimestampGMT: end,
              sleepTimeSeconds: 25_000,
            },
          ],
        };
      }
      if (path.startsWith('/wellness-service/wellness/dailyHeartRate')) {
        return {
          ok: true,
          value: { heartRateValues: [[new Date(2026, 11, 10, 3, 0).getTime(), 52]] },
        };
      }
      if (path.startsWith('/biometric-service')) {
        return {
          ok: true,
          value: [
            {
              zone1Floor: 90,
              zone2Floor: 110,
              zone3Floor: 130,
              zone4Floor: 150,
              zone5Floor: 170,
              sport: 'DEFAULT',
            },
          ],
        };
      }
      return { ok: true, value: [] };
    },
    async getBytes(path) {
      requests.push({ path });
      const failure = fail<Uint8Array | null>();
      if (failure) return failure;
      if (options.noFile) return { ok: true, value: null };
      return { ok: true, value: zipSync({ 'a.fit': heartRateFit(WORKOUT_START + 60_000) }) };
    },
  };
  const client = {
    openSession: jest.fn(async (): Promise<Result<GarminSession>> => {
      requests.push({ path: 'token' });
      const failure = fail<GarminSession>();
      return failure ?? { ok: true, value: session };
    }),
  };
  return { client, requests };
}

function seeded(firstDay = '2026-11-30'): Db {
  const db = createTestDb();
  const [y, m, d] = firstDay.split('-').map(Number);
  const start = new Date(y!, m! - 1, d!, 18, 0).getTime();
  insertWorkout(db, { id: 'first', date: firstDay, startedAt: start, endedAt: start + H });
  insertWorkout(db, {
    id: 'w',
    date: '2026-12-09',
    startedAt: WORKOUT_START + 5 * 60_000,
    endedAt: WORKOUT_START + 55 * 60_000,
  });
  return db;
}

const summaryDates = (requests: Request[]) =>
  requests
    .filter((r) => r.path === '/usersummary-service/v2/dailysummaries')
    .map((r) => [r.params?.startDate, r.params?.endDate]);

describe('a sync', () => {
  it('asks from the first workout on the first sync, and nothing earlier', async () => {
    const db = seeded('2026-11-30');
    const { client, requests } = fakeGarmin();
    expect(await sync(db, 'k', client, { now: () => NOW })).toBe('ok');
    expect(summaryDates(requests)).toEqual([['2026-11-30', '2026-12-10']]);
    expect(requests.every((r) => String(r.params?.startDate ?? '9999') >= '2026-11-30')).toBe(true);
  });

  it('asks in three windows when the first workout is 70 days back', async () => {
    const db = seeded('2026-10-01');
    const { client, requests } = fakeGarmin();
    await sync(db, 'k', client, { now: () => NOW });
    expect(summaryDates(requests)).toEqual([
      ['2026-10-01', '2026-10-31'],
      ['2026-11-01', '2026-12-01'],
      ['2026-12-02', '2026-12-10'],
    ]);
  });

  it('stores the summaries, links the workout, reads its file and the night heart rate', async () => {
    const db = seeded();
    const { client } = fakeGarmin();
    await sync(db, 'k', client, { now: () => NOW });
    expect(daysBetween(db, '2026-12-10', '2026-12-10')[0]?.caloriesTotal).toBe(2000);
    expect(activityOfWorkout(db, 'w')).toMatchObject({
      id: '21000000001',
      fileState: 'done',
      hrSamples: '6466',
    });
    expect(nightOf(db, '2026-12-10')).toMatchObject({ hrState: 'done' });
    expect(getGarminState(db)).toMatchObject({
      lastReason: 'ok',
      lastOkAt: NOW,
      storedFrom: '2026-11-30',
      lastTryAt: NOW,
    });
  });

  it('asks only the last 3 days and no file it has, right after a sync that worked', async () => {
    const db = seeded();
    await sync(db, 'k', fakeGarmin().client, { now: () => NOW });
    const second = fakeGarmin();
    await sync(db, 'k', second.client, { now: () => NOW + 60_000 });
    expect(summaryDates(second.requests)).toEqual([['2026-12-07', '2026-12-10']]);
    expect(second.requests.some((r) => r.path.startsWith('/download-service'))).toBe(false);
    expect(second.requests.some((r) => r.path.startsWith('/biometric-service'))).toBe(false);
    expect(second.requests.some((r) => r.path.includes('dailyHeartRate'))).toBe(false);
  });

  it('keeps what came before a refusal, and asks only for what is missing next time', async () => {
    const db = seeded();
    const first = fakeGarmin({ failAt: { index: 5, reason: 'refused' } });
    expect(await sync(db, 'k', first.client, { now: () => NOW })).toBe('refused');
    expect(first.requests).toHaveLength(5);
    expect(daysBetween(db, '2026-12-10', '2026-12-10')).toHaveLength(1);
    expect(getGarminState(db)).toMatchObject({ lastReason: 'refused', lastOkAt: null });

    const second = fakeGarmin();
    expect(await sync(db, 'k', second.client, { now: () => NOW + 60_000 })).toBe('ok');
    expect(activityOfWorkout(db, 'w')?.fileState).toBe('done');
  });

  it('stops the file stage at a refusal, newest first', async () => {
    const db = seeded();
    const { client, requests } = fakeGarmin({ failAt: { index: 8, reason: 'limited' } });
    expect(await sync(db, 'k', client, { now: () => NOW })).toBe('limited');
    expect(requests.at(-1)?.path).toBe('/download-service/files/activity/21000000001');
    expect(activityOfWorkout(db, 'w')?.fileState).toBe('pending');
  });

  it('marks the key refused when the access is refused', async () => {
    const db = seeded();
    const { client, requests } = fakeGarmin({ failAt: { index: 1, reason: 'refused' } });
    expect(await sync(db, 'k', client, { now: () => NOW })).toBe('refused');
    expect(requests).toEqual([{ path: 'token' }]);
    expect(getGarminState(db).lastReason).toBe('refused');
  });
});

describe('requesting a sync', () => {
  it('with no key, makes no request, writes nothing and logs nothing', async () => {
    const db = seeded();
    const { client } = fakeGarmin();
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await requestSync(db, { readKey: async () => null, client })).toBeNull();
    expect(client.openSession).not.toHaveBeenCalled();
    expect(getGarminState(db)).toMatchObject({ lastTryAt: null, lastReason: null });
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  it('gives the same promise to a second call while one runs', async () => {
    const db = seeded();
    const { client } = fakeGarmin();
    const deps = { readKey: async () => 'k', client, now: () => NOW };
    const a = requestSync(db, deps);
    const b = requestSync(db, deps);
    expect(b).toBe(a);
    await a;
    expect(client.openSession).toHaveBeenCalledTimes(1);
  });

  it('is not tried again by itself after a failure', async () => {
    const db = seeded();
    const { client } = fakeGarmin({ failAt: { index: 1, reason: 'offline' } });
    await requestSync(db, { readKey: async () => 'k', client, now: () => NOW });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(client.openSession).toHaveBeenCalledTimes(1);
  });

  it('stops at a cancel: no request after it, nothing stored, and it gives null', async () => {
    const db = seeded();
    let release = () => undefined as void;
    const until = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { client, requests } = fakeGarmin({ holdAt: { index: 2, until } });
    const job = requestSync(db, { readKey: async () => 'k', client, now: () => NOW });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(requests).toHaveLength(2);

    cancelSync();
    expect(isSyncRunning()).toBe(false);
    release();

    expect(await job).toBeNull();
    expect(requests).toHaveLength(2);
    expect(getGarminState(db)).toMatchObject({ lastReason: null, lastOkAt: null, zones: null });
  });

  it('lets a sync started after a cancel run, whatever the old one does', async () => {
    const db = seeded();
    let releaseOld = () => undefined as void;
    const old = fakeGarmin({
      holdAt: {
        index: 2,
        until: new Promise<void>((resolve) => {
          releaseOld = resolve;
        }),
      },
    });
    const first = requestSync(db, { readKey: async () => 'k', client: old.client, now: () => NOW });
    await new Promise((resolve) => setTimeout(resolve, 0));
    cancelSync();

    const fresh = fakeGarmin();
    const second = requestSync(db, {
      readKey: async () => 'k',
      client: fresh.client,
      now: () => NOW,
    });
    expect(second).not.toBe(first);
    releaseOld();
    expect(await first).toBeNull();
    expect(isSyncRunning()).toBe(true);
    expect(await second).toBe('ok');
    expect(isSyncRunning()).toBe(false);
    expect(old.requests).toHaveLength(2);
  });

  it('uses the access it is given, and asks for none', async () => {
    const db = seeded();
    const opened = fakeGarmin();
    const result = await opened.client.openSession();
    const session = result.ok ? result.value : null;
    const { client, requests } = fakeGarmin();
    expect(
      await requestSync(db, {
        readKey: async () => 'k',
        client,
        now: () => NOW,
        session: session!,
      }),
    ).toBe('ok');
    expect(client.openSession).not.toHaveBeenCalled();
    expect(requests).toHaveLength(0);
    expect(opened.requests.filter((r) => r.path === 'token')).toHaveLength(1);
  });

  it('ends as unexpected, and tells, when something of the app breaks in the middle', async () => {
    const db = seeded();
    const broken = new Error('disk full');
    const spy = jest.spyOn(garminRepository, 'upsertDays').mockImplementation(() => {
      throw broken;
    });
    const onError = jest.fn();
    const { client } = fakeGarmin();
    expect(
      await requestSync(db, { readKey: async () => 'k', client, now: () => NOW, onError }),
    ).toBe('unexpected');
    spy.mockRestore();
    expect(onError).toHaveBeenCalledWith(broken);
    expect(getGarminState(db)).toMatchObject({ lastReason: 'unexpected', lastOkAt: null });
  });

  it('asks again for a recent workout file that came empty', async () => {
    const db = seeded();
    await sync(db, 'k', fakeGarmin({ noFile: true }).client, { now: () => NOW });
    expect(activityOfWorkout(db, 'w')?.fileState).toBe('none');
    const second = fakeGarmin();
    await sync(db, 'k', second.client, { now: () => NOW + 60_000 });
    expect(second.requests.some((r) => r.path.startsWith('/download-service'))).toBe(true);
    expect(activityOfWorkout(db, 'w')?.fileState).toBe('done');
  });
});
