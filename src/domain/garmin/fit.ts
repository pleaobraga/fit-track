import { unzipSync } from 'fflate';

import type { Reading } from './types';

/*
 * A reader of FIT files (the format of Garmin's workout files) that keeps only the messages it
 * is asked for. It knows the file header, definition and data records in both byte orders, the
 * compressed-timestamp header and developer fields (skipped by their size). A value equal to
 * its type's "invalid" is left out. A file cut short gives what was read so far; nothing throws.
 */

/** FIT times count seconds from 31/12/1989 00:00 UTC. */
export const FIT_EPOCH_SECONDS = 631_065_600;

export type FitValue = number | number[] | string;
export type FitRow = Record<number, FitValue>;
export type FitMessages = Record<number, FitRow[]>;

type BaseType = {
  size: number;
  read: (view: DataView, at: number, little: boolean) => number;
  invalid: number | null;
};

const u8: BaseType['read'] = (v, at) => v.getUint8(at);
/** By base type number (the low five bits of the base type byte). */
const BASE_TYPES: Record<number, BaseType> = {
  0: { size: 1, read: u8, invalid: 0xff },
  1: { size: 1, read: (v, at) => v.getInt8(at), invalid: 0x7f },
  2: { size: 1, read: u8, invalid: 0xff },
  3: { size: 2, read: (v, at, le) => v.getInt16(at, le), invalid: 0x7fff },
  4: { size: 2, read: (v, at, le) => v.getUint16(at, le), invalid: 0xffff },
  5: { size: 4, read: (v, at, le) => v.getInt32(at, le), invalid: 0x7fffffff },
  6: { size: 4, read: (v, at, le) => v.getUint32(at, le), invalid: 0xffffffff },
  8: { size: 4, read: (v, at, le) => v.getFloat32(at, le), invalid: null },
  9: { size: 8, read: (v, at, le) => v.getFloat64(at, le), invalid: null },
  10: { size: 1, read: u8, invalid: 0 },
  11: { size: 2, read: (v, at, le) => v.getUint16(at, le), invalid: 0 },
  12: { size: 4, read: (v, at, le) => v.getUint32(at, le), invalid: 0 },
};
const STRING = 7;

type Field = { number: number; size: number; base: number };
type Definition = { message: number; little: boolean; fields: Field[]; developerSize: number };

function readField(view: DataView, at: number, field: Field, little: boolean): FitValue | null {
  const baseNumber = field.base & 0x1f;
  if (baseNumber === STRING) {
    const bytes = new Uint8Array(view.buffer, view.byteOffset + at, field.size);
    const end = bytes.indexOf(0);
    let text = '';
    for (const byte of end === -1 ? bytes : bytes.subarray(0, end))
      text += String.fromCharCode(byte);
    return text === '' ? null : text;
  }
  const type = BASE_TYPES[baseNumber];
  if (type === undefined || field.size < type.size) return null;
  const values: number[] = [];
  let valid = 0;
  for (let offset = 0; offset + type.size <= field.size; offset += type.size) {
    const value = type.read(view, at + offset, little);
    const isInvalid = type.invalid === null ? !Number.isFinite(value) : value === type.invalid;
    values.push(isInvalid ? Number.NaN : value);
    if (!isInvalid) valid += 1;
  }
  if (valid === 0) return null;
  return values.length === 1 ? (values[0] as number) : values;
}

/** The messages numbered in `wanted` (all of them when it is left out), each a list of rows. */
export function readFit(bytes: Uint8Array, wanted?: ReadonlySet<number>): FitMessages {
  const messages: FitMessages = {};
  if (bytes.length < 12) return messages;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = view.getUint8(0);
  const dataSize = view.getUint32(4, true);
  const end = Math.min(headerSize + dataSize, bytes.length);
  const definitions = new Map<number, Definition>();
  let position = headerSize;
  let lastTimestamp = 0;
  try {
    while (position < end) {
      const head = view.getUint8(position);
      position += 1;
      let local: number;
      let offset: number | null = null;
      let isDefinition = false;
      if (head & 0x80) {
        local = (head >> 5) & 0x3;
        offset = head & 0x1f;
      } else {
        local = head & 0x0f;
        isDefinition = (head & 0x40) !== 0;
      }
      if (isDefinition) {
        if (position + 5 > end) break;
        const little = view.getUint8(position + 1) === 0;
        const message = view.getUint16(position + 2, little);
        const count = view.getUint8(position + 4);
        position += 5;
        const fields: Field[] = [];
        for (let i = 0; i < count; i += 1) {
          fields.push({
            number: view.getUint8(position),
            size: view.getUint8(position + 1),
            base: view.getUint8(position + 2),
          });
          position += 3;
        }
        let developerSize = 0;
        if (head & 0x20) {
          const developerCount = view.getUint8(position);
          position += 1;
          for (let i = 0; i < developerCount; i += 1) {
            developerSize += view.getUint8(position + 1);
            position += 3;
          }
        }
        definitions.set(local, { message, little, fields, developerSize });
        continue;
      }
      const definition = definitions.get(local);
      if (definition === undefined) break;
      const size = definition.fields.reduce((sum, field) => sum + field.size, 0);
      if (position + size + definition.developerSize > end) break;
      const keep = wanted === undefined || wanted.has(definition.message);
      const row: FitRow = {};
      for (const field of definition.fields) {
        if (keep || field.number === 253) {
          const value = readField(view, position, field, definition.little);
          if (value !== null) row[field.number] = value;
        }
        position += field.size;
      }
      position += definition.developerSize;
      const stamp = row[253];
      if (typeof stamp === 'number') {
        lastTimestamp = stamp;
      } else if (offset !== null) {
        if (offset < (lastTimestamp & 0x1f)) lastTimestamp += 0x20;
        lastTimestamp = (lastTimestamp & ~0x1f) + offset;
        row[253] = lastTimestamp;
      }
      if (keep) (messages[definition.message] ??= []).push(row);
    }
  } catch {
    // A file cut short in the middle of a record: keep what was read.
  }
  return messages;
}

/** A FIT time (seconds from the FIT epoch) as epoch milliseconds. */
export function fitTimeToMs(seconds: number): number {
  return (seconds + FIT_EPOCH_SECONDS) * 1000;
}

export const RECORD = 20;
export const RECOVERY = 140;
export const SET = 225;
export const WANTED_MESSAGES: ReadonlySet<number> = new Set([RECORD, RECOVERY, SET]);

/** Message 20 (`record`): the time (field 253) and the heart rate (field 3) of each record. */
export function heartRateOf(messages: FitMessages): Reading[] {
  const pairs: Reading[] = [];
  for (const row of messages[RECORD] ?? []) {
    const time = row[253];
    const beats = row[3];
    if (typeof time !== 'number' || typeof beats !== 'number' || beats <= 0) continue;
    pairs.push([fitTimeToMs(time), beats]);
  }
  return pairs.sort((a, b) => a[0] - b[0]);
}

/** Message 140, field 9: the recovery time in minutes, as the watch seems to keep it. */
export function recoveryMinutesOf(messages: FitMessages): number | null {
  for (const row of messages[RECOVERY] ?? []) {
    const value = row[9];
    if (typeof value === 'number' && value >= 0) return value;
  }
  return null;
}

/**
 * Message 225 (`set`), in file order: the start and end of each row that is a set (field 5 is
 * 1; 0 is a rest). Only the times: the watch's repetitions, load and exercise (fields 3, 4 and
 * 7) are wrong or missing and are never read.
 */
export function setMarksOf(messages: FitMessages): [number, number][] {
  const marks: [number, number][] = [];
  for (const row of messages[SET] ?? []) {
    if (row[5] !== 1) continue;
    const start = row[6];
    const duration = row[0];
    if (typeof start !== 'number' || typeof duration !== 'number' || duration < 0) continue;
    const startMs = fitTimeToMs(start);
    marks.push([startMs, startMs + Math.round(duration)]);
  }
  return marks;
}

/** The first `.fit` file inside the ZIP Garmin hands out, or null. */
export function unzipActivity(bytes: Uint8Array): Uint8Array | null {
  try {
    const files = unzipSync(bytes, { filter: (file) => file.name.toLowerCase().endsWith('.fit') });
    const name = Object.keys(files).sort()[0];
    return name === undefined ? null : (files[name] ?? null);
  } catch {
    return null;
  }
}
