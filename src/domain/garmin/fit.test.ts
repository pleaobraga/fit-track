import { zipSync } from 'fflate';

import {
  fitTimeToMs,
  FIT_EPOCH_SECONDS,
  heartRateOf,
  readFit,
  recoveryMinutesOf,
  setMarksOf,
  unzipActivity,
  WANTED_MESSAGES,
} from './fit';
import { ENUM, FitWriter, UINT16, UINT32, UINT8, type FieldSpec } from './testing/fitWriter';

/** 08/12/2026 10:00:00 UTC in FIT seconds. */
const START = Date.UTC(2026, 11, 8, 10, 0, 0) / 1000 - FIT_EPOCH_SECONDS;

const RECORD_FIELDS: FieldSpec[] = [
  { number: 253, size: 4, base: UINT32 },
  { number: 3, size: 1, base: UINT8 },
];
const COMPRESSED_RECORD_FIELDS: FieldSpec[] = [{ number: 3, size: 1, base: UINT8 }];
const RECOVERY_FIELDS: FieldSpec[] = [
  { number: 253, size: 4, base: UINT32 },
  { number: 9, size: 2, base: UINT16 },
];
const SET_FIELDS: FieldSpec[] = [
  { number: 0, size: 4, base: UINT32 },
  { number: 3, size: 2, base: UINT16 },
  { number: 4, size: 2, base: UINT16 },
  { number: 5, size: 1, base: UINT8 },
  { number: 6, size: 4, base: UINT32 },
  { number: 7, size: 2, base: UINT16 },
];
const UNKNOWN_FIELDS: FieldSpec[] = [{ number: 1, size: 2, base: UINT16 }];

function workoutFile(): Uint8Array {
  return new FitWriter()
    .definition(0, 20, RECORD_FIELDS)
    .data(0, RECORD_FIELDS, [START, 98])
    .data(0, RECORD_FIELDS, [START + 1, 0xff]) // no reading
    .data(0, RECORD_FIELDS, [START + 2, 104])
    .definition(1, 20, COMPRESSED_RECORD_FIELDS)
    .data(1, COMPRESSED_RECORD_FIELDS, [110], { compressedOffset: (START + 3) & 0x1f })
    .definition(2, 999, UNKNOWN_FIELDS, { developerSizes: [3] })
    .data(2, UNKNOWN_FIELDS, [7], { developer: [1, 2, 3] })
    .definition(3, 225, SET_FIELDS, { big: true })
    .data(3, SET_FIELDS, [42_000, 12, 640, 1, START + 10, 0xffff], { big: true })
    .data(3, SET_FIELDS, [90_000, 0xffff, 0xffff, 0, START + 52, 0xffff], { big: true })
    .data(3, SET_FIELDS, [38_500, 10, 640, 1, START + 142, 0xffff], { big: true })
    .definition(0, 140, RECOVERY_FIELDS)
    .data(0, RECOVERY_FIELDS, [START + 200, 1260])
    .build();
}

describe('reading a FIT file', () => {
  it('reads records, the compressed timestamp, both byte orders, and skips developer fields', () => {
    const messages = readFit(workoutFile());
    expect(messages[20]).toEqual([
      { 253: START, 3: 98 },
      { 253: START + 1 },
      { 253: START + 2, 3: 104 },
      { 253: START + 3, 3: 110 },
    ]);
    expect(messages[999]).toEqual([{ 1: 7 }]);
    expect(messages[225]?.[0]).toEqual({ 0: 42_000, 3: 12, 4: 640, 5: 1, 6: START + 10 });
    expect(messages[140]).toEqual([{ 253: START + 200, 9: 1260 }]);
  });

  it('keeps only the messages asked for', () => {
    expect(Object.keys(readFit(workoutFile(), WANTED_MESSAGES)).sort()).toEqual([
      '140',
      '20',
      '225',
    ]);
  });

  it('gives the heart rate with its times', () => {
    expect(heartRateOf(readFit(workoutFile()))).toEqual([
      [fitTimeToMs(START), 98],
      [fitTimeToMs(START + 2), 104],
      [fitTimeToMs(START + 3), 110],
    ]);
  });

  it('gives the recovery minutes, or null when the file has none', () => {
    expect(recoveryMinutesOf(readFit(workoutFile()))).toBe(1260);
    expect(recoveryMinutesOf({})).toBeNull();
  });

  it('gives the start and end of each set, leaving rests out and never the reps or load', () => {
    const marks = setMarksOf(readFit(workoutFile()));
    expect(marks).toEqual([
      [fitTimeToMs(START + 10), fitTimeToMs(START + 10) + 42_000],
      [fitTimeToMs(START + 142), fitTimeToMs(START + 142) + 38_500],
    ]);
  });

  it('gives what was read so far from a file cut short, without throwing', () => {
    const whole = workoutFile();
    const cut = whole.slice(0, 40);
    expect(() => readFit(cut)).not.toThrow();
    expect(readFit(cut)[20]?.length).toBeGreaterThan(0);
    expect(readFit(new Uint8Array([1, 2, 3]))).toEqual({});
  });

  it('opens the FIT file inside the ZIP Garmin hands out', () => {
    const file = workoutFile();
    const zip = zipSync({ 'readme.txt': new Uint8Array([65]), '21000000001_ACTIVITY.fit': file });
    expect(unzipActivity(zip)).toEqual(file);
    expect(unzipActivity(zipSync({ 'a.txt': new Uint8Array([65]) }))).toBeNull();
    expect(unzipActivity(new Uint8Array([1, 2, 3, 4]))).toBeNull();
  });

  it('reads an enum field', () => {
    const fields: FieldSpec[] = [{ number: 5, size: 1, base: ENUM }];
    const file = new FitWriter().definition(0, 225, fields).data(0, fields, [1]).build();
    expect(readFit(file)[225]).toEqual([{ 5: 1 }]);
  });
});
