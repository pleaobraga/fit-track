import type { Reading } from './types';

/*
 * Heart rate is stored as text: one sample per step (a second in a workout, two minutes in a
 * night), two hexadecimal digits each, `00` where there was no reading. An hour of workout is
 * 7,200 characters.
 */

const MAX_BEATS = 254;

/** Samples one step apart from `startedAt`; a step with no reading is null. */
/** Night heart rate is stored one reading per 2 minutes. */
export const NIGHT_STEP_SECONDS = 120;

export type Samples = { startedAt: number; stepSeconds: number; values: (number | null)[] };

/** The readings laid on steps from `startedAt`; several in one step keep the last. */
export function encodeSamples(pairs: Reading[], startedAt: number, stepSeconds: number): string {
  const step = stepSeconds * 1000;
  const values: number[] = [];
  for (const [time, beats] of pairs) {
    const index = Math.round((time - startedAt) / step);
    if (index < 0) continue;
    while (values.length < index) values.push(0);
    values[index] = Math.max(1, Math.min(MAX_BEATS, Math.round(beats)));
  }
  return values.map((value) => value.toString(16).padStart(2, '0')).join('');
}

export function decodeSamples(text: string, startedAt: number, stepSeconds: number): Samples {
  const values: (number | null)[] = [];
  for (let i = 0; i + 1 < text.length; i += 2) {
    const value = Number.parseInt(text.slice(i, i + 2), 16);
    values.push(Number.isFinite(value) && value > 0 ? value : null);
  }
  return { startedAt, stepSeconds, values };
}

/** The samples from `from` up to (not including) `to`, epoch ms. */
export function sliceSamples(samples: Samples, from: number, to: number): Samples {
  const step = samples.stepSeconds * 1000;
  const first = Math.max(0, Math.ceil((from - samples.startedAt) / step));
  const last = Math.min(samples.values.length, Math.ceil((to - samples.startedAt) / step));
  return {
    startedAt: samples.startedAt + first * step,
    stepSeconds: samples.stepSeconds,
    values: last > first ? samples.values.slice(first, last) : [],
  };
}

function readingsOf(samples: Samples): number[] {
  return samples.values.filter((value): value is number => value !== null);
}

export function averageOf(samples: Samples): number | null {
  const values = readingsOf(samples);
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function maxOf(samples: Samples): number | null {
  const values = readingsOf(samples);
  return values.length === 0 ? null : values.reduce((a, b) => (b > a ? b : a));
}

export function minOf(samples: Samples): number | null {
  const values = readingsOf(samples);
  return values.length === 0 ? null : values.reduce((a, b) => (b < a ? b : a));
}
