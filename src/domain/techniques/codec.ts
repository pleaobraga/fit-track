import { isKnownExtra, isKnownParts, isKnownWay } from './catalog';
import type { Extra, Part, Parts, Technique, Tempo, Way } from './types';

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A whole number, or null for anything else. */
function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : null;
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function readPart(value: unknown): Part {
  const item = isObject(value) ? value : {};
  return {
    plannedLoadGrams: numberOrNull(item.plannedLoadGrams),
    plannedReps: numberOrNull(item.plannedReps),
    loadGrams: numberOrNull(item.loadGrams),
    reps: numberOrNull(item.reps),
    completedAt: numberOrNull(item.completedAt),
    note: textOrNull(item.note),
  };
}

function readParts(value: unknown): Parts | null {
  if (!isObject(value) || !isKnownParts(value.kind)) return null;
  const items = Array.isArray(value.items) ? value.items.map(readPart) : [];
  return { kind: value.kind, pauseSeconds: numberOrNull(value.pauseSeconds), items };
}

function readExtra(value: unknown): Extra | null {
  if (!isObject(value) || !isKnownExtra(value.kind)) return null;
  return {
    kind: value.kind,
    plannedAmount: numberOrNull(value.plannedAmount),
    amount: numberOrNull(value.amount),
  };
}

function readTempo(value: unknown): Tempo | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const numbers = value.map(numberOrNull);
  if (numbers.some((n) => n === null)) return null;
  return numbers as Tempo;
}

function readWay(value: unknown): Way | null {
  if (!isObject(value) || !isKnownWay(value.kind)) return null;
  if (value.kind === 'tempo' || value.kind === 'super_slow') {
    const tempo = readTempo(value.tempo);
    return tempo === null ? null : { kind: value.kind, tempo };
  }
  const seconds = numberOrNull(value.seconds);
  return seconds === null ? null : { kind: value.kind, seconds };
}

function present<T>(value: T | null): value is T {
  return value !== null;
}

const isEmpty = (technique: Technique) =>
  technique.parts === null && technique.extras.length === 0 && technique.ways.length === 0;

/**
 * Reads the `technique` column of a set. Never throws: text that is not JSON, or holds nothing this
 * version knows, is null; an unknown kind inside drops that item only.
 */
export function parseTechnique(text: string | null | undefined): Technique | null {
  if (text === null || text === undefined) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  const technique: Technique = {
    parts: readParts(value.parts),
    extras: Array.isArray(value.extras) ? value.extras.map(readExtra).filter(present) : [],
    ways: Array.isArray(value.ways) ? value.ways.map(readWay).filter(present) : [],
  };
  return isEmpty(technique) ? null : technique;
}

function writePart(part: Part): Part {
  return {
    plannedLoadGrams: part.plannedLoadGrams,
    plannedReps: part.plannedReps,
    loadGrams: part.loadGrams,
    reps: part.reps,
    completedAt: part.completedAt,
    note: part.note,
  };
}

function writeWay(way: Way): Way {
  return 'tempo' in way
    ? { kind: way.kind, tempo: way.tempo }
    : { kind: way.kind, seconds: way.seconds };
}

/**
 * The text the column keeps. "Nothing" has one spelling, null; the keys are always in the same
 * order, so the same technique always gives the same text (the routine compares texts).
 */
export function serializeTechnique(technique: Technique | null | undefined): string | null {
  if (!technique || isEmpty(technique)) return null;
  return JSON.stringify({
    parts:
      technique.parts === null
        ? null
        : {
            kind: technique.parts.kind,
            pauseSeconds: technique.parts.pauseSeconds,
            items: technique.parts.items.map(writePart),
          },
    extras: technique.extras.map((extra) => ({
      kind: extra.kind,
      plannedAmount: extra.plannedAmount,
      amount: extra.amount,
    })),
    ways: technique.ways.map(writeWay),
  });
}

/** Null for a technique that holds nothing, so callers keep one spelling of "none". */
export function orNull(technique: Technique | null | undefined): Technique | null {
  return !technique || isEmpty(technique) ? null : technique;
}
