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
} from './parse';
import {
  T0,
  activitiesAnswer,
  activitiesBroken,
  bodyBatteryAnswer,
  bodyBatteryBroken,
  daysAnswer,
  daysBroken,
  heartRateAnswer,
  hrvAnswer,
  hrvBroken,
  nightsAnswer,
  nightsBroken,
  zonesAnswer,
} from './testing/fixtures';

const WRONG_CONTAINERS: unknown[] = [null, undefined, 42, 'x', {}, [], { data: 'x' }, true];

describe('reading the activity list', () => {
  it('fills every column from its field', () => {
    expect(parseActivities(activitiesAnswer)).toEqual([
      {
        id: '21000000001',
        typeKey: 'strength_training',
        startedAt: T0,
        endedAt: T0 + 3_720_250,
        durationSeconds: 3601,
        calories: 412,
        bmrCalories: 88,
        averageHr: 118,
        maxHr: 162,
        zone1Seconds: 900,
        zone2Seconds: 1500,
        zone3Seconds: 800,
        zone4Seconds: 300,
        zone5Seconds: 101,
        aerobicEffect10: 28,
        anaerobicEffect10: 14,
        trainingLoad: 62,
        bodyBatteryChange: -14,
      },
      expect.objectContaining({
        id: '21000000002',
        typeKey: 'walking',
        endedAt: T0 + 6 * 3_600_000 + 1_200_000,
        averageHr: null,
        zone1Seconds: null,
        bodyBatteryChange: null,
      }),
    ]);
  });

  it('drops an item with no id or no start, and nulls what is not a number', () => {
    const rows = parseActivities(activitiesBroken);
    expect(rows.map((row) => row.id)).toEqual(['21000000004']);
    expect(rows[0]).toMatchObject({
      typeKey: null,
      endedAt: T0,
      durationSeconds: null,
      calories: null,
      averageHr: null,
      zone1Seconds: null,
      aerobicEffect10: null,
      bodyBatteryChange: null,
    });
  });
});

describe('reading the daily summaries', () => {
  it('fills every column from its field', () => {
    expect(parseDays(daysAnswer)).toEqual([
      {
        date: '2026-12-08',
        caloriesTotal: 2650,
        caloriesActive: 780,
        caloriesResting: 1870,
        steps: 9120,
        restingHr: 54,
        minHr: 48,
        maxHr: 162,
        bodyBatteryHigh: 88,
        bodyBatteryLow: 21,
        bodyBatteryLatest: 35,
        bodyBatteryCharged: 52,
        bodyBatteryDrained: 67,
      },
    ]);
  });

  it('drops a day with a wrong date and nulls the rest', () => {
    expect(parseDays(daysBroken)).toEqual([
      expect.objectContaining({
        date: '2026-12-09',
        caloriesTotal: null,
        restingHr: null,
        bodyBatteryHigh: null,
      }),
    ]);
  });
});

describe('reading the sleep summaries', () => {
  it('fills every column from its field', () => {
    expect(parseNights(nightsAnswer)).toEqual([
      {
        date: '2026-12-08',
        startedAt: T0 - 8 * 3_600_000,
        endedAt: T0 - 30 * 60_000,
        sleepSeconds: 25_200,
        deepSeconds: 5_400,
        lightSeconds: 13_500,
        remSeconds: 6_300,
        awakeSeconds: 1_800,
        score: 81,
        scoreKey: 'GOOD',
        deepIdealLow: 16,
        deepIdealHigh: 33,
        lightIdealLow: 30,
        lightIdealHigh: 64,
        remIdealLow: 21,
        remIdealHigh: 31,
        avgHr: 52,
        awakeCount: 2,
        respirationAvg: 15,
        respirationLow: 11,
        respirationHigh: 19,
        sleepNeedMinutes: 470,
      },
    ]);
  });

  it('nulls what cannot be read and drops a night with no date', () => {
    expect(parseNights(nightsBroken)).toEqual([
      expect.objectContaining({
        date: '2026-12-09',
        sleepSeconds: null,
        score: null,
        scoreKey: null,
      }),
    ]);
  });
});

describe('reading the HRV summaries', () => {
  it('fills every column from its field', () => {
    expect(parseHrv(hrvAnswer)).toEqual([
      {
        date: '2026-12-08',
        hrvLastNight: 47,
        hrvWeeklyAvg: 45,
        hrvBalancedLow: 41,
        hrvBalancedUpper: 53,
        hrvStatus: 'BALANCED',
      },
    ]);
  });

  it('gives nothing when the summaries are not a list', () => {
    expect(parseHrv(hrvBroken)).toEqual([]);
  });
});

describe('reading the Body Battery', () => {
  it('sorts the readings of a day and tells the last one', () => {
    const [day] = parseBodyBattery(bodyBatteryAnswer);
    expect(day?.readings).toEqual([
      [T0 - 8 * 3_600_000, 22],
      [T0 - 25 * 60_000, 81],
      [T0 + 3 * 3_600_000, 60],
    ]);
    expect(day && lastReadingAt(day)).toBe(T0 + 3 * 3_600_000);
  });

  it('skips a reading it cannot read', () => {
    expect(parseBodyBattery(bodyBatteryBroken)).toEqual([
      { date: '2026-12-08', readings: [[T0, 40]] },
    ]);
  });

  it('finds the level at both ends of a night, within 30 minutes', () => {
    const readings = parseBodyBattery(bodyBatteryAnswer)[0]?.readings ?? [];
    expect(batteryAcross(readings, T0 - 8 * 3_600_000 + 10 * 60_000, T0 - 30 * 60_000)).toEqual({
      start: 22,
      end: 81,
    });
    expect(batteryAcross(readings, T0 - 5 * 3_600_000, T0 + 90 * 60_000)).toEqual({
      start: null,
      end: null,
    });
  });
});

describe('reading the heart rate of a day', () => {
  it('keeps the readings with a heart rate, in order', () => {
    expect(parseDailyHeartRate(heartRateAnswer)).toEqual([
      [T0, 58],
      [T0 + 120_000, 61],
    ]);
  });
});

describe('reading the heart-rate zones', () => {
  it('gives the five floors and the maximum', () => {
    expect(parseZones(zonesAnswer)).toEqual({ floors: [93, 111, 130, 148, 167], maxHr: 185 });
  });

  it('gives nothing when a floor is missing or out of order', () => {
    expect(parseZones([{ ...zonesAnswer[0], zone3Floor: null }])).toBeNull();
    expect(parseZones([{ ...zonesAnswer[0], zone3Floor: 100 }])).toBeNull();
  });
});

describe('every reader, on an answer of the wrong shape', () => {
  it.each(WRONG_CONTAINERS.map((value) => [JSON.stringify(value) ?? 'undefined', value]))(
    'gives nothing for %s and does not throw',
    (_name, value) => {
      expect(parseActivities(value)).toEqual([]);
      expect(parseDays(value)).toEqual([]);
      expect(parseNights(value)).toEqual([]);
      expect(parseHrv(value)).toEqual([]);
      expect(parseBodyBattery(value)).toEqual([]);
      expect(parseDailyHeartRate(value)).toEqual([]);
      expect(parseZones(value)).toBeNull();
    },
  );
});
