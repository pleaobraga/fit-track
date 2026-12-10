/*
 * Garmin answers written by hand with invented values, one whole answer per request, in the
 * shapes the personal API gives. Each has a broken twin: fields missing, strings for numbers,
 * null, an object where a list was.
 */

/** 08/12/2026 07:00 local, for tests that need a fixed time. */
export const T0 = new Date(2026, 11, 8, 7, 0).getTime();

export const activitiesAnswer = [
  {
    activityId: 21000000001,
    activityName: 'Treino de força',
    activityType: { typeId: 13, typeKey: 'strength_training' },
    startTimeGMT: '2026-12-08 10:00:00',
    beginTimestamp: T0,
    duration: 3600.5,
    elapsedDuration: 3720.25,
    calories: 412.0,
    bmrCalories: 88.0,
    averageHR: 118.0,
    maxHR: 162.0,
    hrTimeInZone_1: 900.0,
    hrTimeInZone_2: 1500.0,
    hrTimeInZone_3: 800.0,
    hrTimeInZone_4: 300.0,
    hrTimeInZone_5: 100.5,
    aerobicTrainingEffect: 2.8,
    anaerobicTrainingEffect: 1.4,
    activityTrainingLoad: 61.7,
    differenceBodyBattery: -14,
  },
  {
    activityId: 21000000002,
    activityType: { typeKey: 'walking' },
    beginTimestamp: T0 + 6 * 3_600_000,
    duration: 1200.0,
    calories: 90.0,
  },
];

export const activitiesBroken = [
  { activityId: 'abc', beginTimestamp: T0 },
  { beginTimestamp: T0 },
  { activityId: 21000000003 },
  {
    activityId: 21000000004,
    activityType: null,
    beginTimestamp: T0,
    duration: 'longa',
    calories: -5,
    averageHR: Number.NaN,
    hrTimeInZone_1: '900',
    aerobicTrainingEffect: null,
    differenceBodyBattery: '−3',
  },
  'not an activity',
  null,
];

export const daysAnswer = {
  data: [
    {
      calendarDate: '2026-12-08',
      calories: { burnedTotal: 2650, burnedActive: 780, burnedResting: 1870 },
      movement: { steps: { goal: 8000, value: 9120, distanceInMeters: 7100.5 } },
      heartRate: { restingValue: 54, minValue: 48, maxValue: 162 },
      bodyBattery: {
        maxValue: 88,
        minValue: 21,
        latestValue: 35,
        chargedValue: 52,
        drainedValue: 67,
      },
    },
  ],
};

export const daysBroken = {
  data: [
    { calendarDate: '08/12/2026', calories: { burnedTotal: 2000 } },
    { calendarDate: '2026-12-09', calories: 'muitas', heartRate: null, bodyBattery: [] },
  ],
};

export const nightsAnswer = [
  {
    calendarDate: '2026-12-08',
    sleepStartTimestampGMT: T0 - 8 * 3_600_000,
    sleepEndTimestampGMT: T0 - 30 * 60_000,
    sleepTimeSeconds: 25_200,
    deepSleepSeconds: 5_400,
    lightSleepSeconds: 13_500,
    remSleepSeconds: 6_300,
    awakeSleepSeconds: 1_800,
    avgHeartRate: 52.4,
    awakeCount: 2,
    averageRespirationValue: 14.6,
    lowestRespirationValue: 11.0,
    highestRespirationValue: 19.0,
    sleepNeed: { baseline: 480, actual: 470 },
    sleepScores: {
      overall: { value: 81, qualifierKey: 'GOOD' },
      deepPercentage: { value: 21, optimalStart: 16.0, optimalEnd: 33.0 },
      lightPercentage: { value: 54, optimalStart: 30.0, optimalEnd: 64.0 },
      remPercentage: { value: 25, optimalStart: 21.0, optimalEnd: 31.0 },
    },
  },
];

export const nightsBroken = [
  { calendarDate: '2026-12-09', sleepTimeSeconds: '7h', sleepScores: { overall: 'boa' } },
  { sleepTimeSeconds: 25_200 },
];

export const hrvAnswer = {
  hrvSummaries: [
    {
      calendarDate: '2026-12-08',
      lastNightAvg: 47,
      weeklyAvg: 45,
      baseline: { lowUpper: 38, balancedLow: 41, balancedUpper: 53, markerValue: 0.4 },
      status: 'BALANCED',
    },
  ],
};

export const hrvBroken = { hrvSummaries: { calendarDate: '2026-12-08' } };

export const bodyBatteryAnswer = [
  {
    date: '2026-12-08',
    charged: 52,
    drained: 67,
    bodyBatteryValuesArray: [
      [T0 + 3 * 3_600_000, 60],
      [T0 - 8 * 3_600_000, 22],
      [T0 - 25 * 60_000, 81],
    ],
  },
];

export const bodyBatteryBroken = [
  { date: '2026-12-08', bodyBatteryValuesArray: [[T0, null], 'x', [-1, 50], [T0, 40, 'MEASURED']] },
  { date: 2026 },
];

export const heartRateAnswer = {
  calendarDate: '2026-12-08',
  heartRateValues: [
    [T0 + 120_000, 61],
    [T0, 58],
    [T0 + 240_000, null],
    [T0 + 360_000, 0],
  ],
};

export const zonesAnswer = [
  {
    trainingMethod: 'HR_MAX',
    zone1Floor: 93,
    zone2Floor: 111,
    zone3Floor: 130,
    zone4Floor: 148,
    zone5Floor: 167,
    maxHeartRateUsed: 185,
    sport: 'DEFAULT',
  },
];
