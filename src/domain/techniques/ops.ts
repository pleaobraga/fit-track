import {
  DEFAULT_TEMPO,
  PARTS,
  SERIE_21_LABELS,
  SERIE_21_REPS,
  SUPER_SLOW_TEMPO,
  WAY_DEFAULT_SECONDS,
} from './catalog';
import { orNull } from './codec';
import type { ExtraKind, Part, PartsKind, Technique, Way, WayKind } from './types';
import { EMPTY_TECHNIQUE } from './types';

/** The numbers a set row has, planned and done: what turning parts on starts from. */
export type SetNumbers = {
  plannedLoadGrams: number | null;
  plannedReps: number | null;
  loadGrams: number | null;
  reps: number | null;
  completedAt?: number | null;
};

const emptyPart = (note: string | null = null): Part => ({
  plannedLoadGrams: null,
  plannedReps: null,
  loadGrams: null,
  reps: null,
  completedAt: null,
  note,
});

function firstPart(numbers: SetNumbers): Part {
  return {
    plannedLoadGrams: numbers.plannedLoadGrams,
    plannedReps: numbers.plannedReps,
    loadGrams: numbers.loadGrams,
    reps: numbers.reps,
    completedAt: numbers.completedAt ?? null,
    note: null,
  };
}

function withParts(technique: Technique, items: Part[]): Technique {
  return technique.parts === null
    ? technique
    : { ...technique, parts: { ...technique.parts, items } };
}

/**
 * Turns a set into parts of `kind`. A set with no parts gets the first part with its numbers and the
 * others empty (3; 4 in a strip set; the série 21 its three labelled parts of 7 repetitions). A set
 * that already has parts keeps them and their numbers, and only changes the kind.
 */
export function applyParts(
  technique: Technique | null,
  kind: PartsKind,
  numbers: SetNumbers,
): Technique {
  const base = technique ?? EMPTY_TECHNIQUE;
  const want = PARTS[kind].initialParts;
  if (base.parts !== null) {
    const items = [...base.parts.items];
    while (items.length < want && kind === 'strip_set') items.push(emptyPart());
    const labelled =
      kind === 'serie_21'
        ? items.map((part, index) => ({ ...part, note: SERIE_21_LABELS[index] ?? part.note }))
        : items.map((part) => (base.parts?.kind === 'serie_21' ? { ...part, note: null } : part));
    return { ...base, parts: { ...base.parts, kind, items: labelled } };
  }
  let items: Part[];
  if (kind === 'serie_21') {
    items = SERIE_21_LABELS.map((label, index) => ({
      ...(index === 0 ? firstPart(numbers) : emptyPart()),
      plannedLoadGrams: numbers.plannedLoadGrams,
      plannedReps: SERIE_21_REPS,
      note: label,
    }));
  } else {
    items = [firstPart(numbers), ...Array.from({ length: want - 1 }, () => emptyPart())];
    if (PARTS[kind].sameLoad) {
      items = items.map((part) => ({ ...part, plannedLoadGrams: numbers.plannedLoadGrams }));
    }
  }
  return { ...base, parts: { kind, pauseSeconds: null, items } };
}

/** "Sem partes": the parts go and the set gets back the numbers of the first part. */
export function removeParts(technique: Technique | null): {
  technique: Technique | null;
  numbers: SetNumbers | null;
} {
  const first = technique?.parts?.items[0];
  if (!technique || !first) return { technique, numbers: null };
  return {
    technique: orNull({ ...technique, parts: null }),
    numbers: {
      plannedLoadGrams: first.plannedLoadGrams,
      plannedReps: first.plannedReps,
      loadGrams: first.loadGrams,
      reps: first.reps,
    },
  };
}

/** "Tirar tudo". */
export function clearAll(): null {
  return null;
}

/** One more empty part at the end; in a same-load technique it comes with the first part's load. */
export function addPart(technique: Technique): Technique {
  if (technique.parts === null) return technique;
  const first = technique.parts.items[0];
  const part = emptyPart();
  if (PARTS[technique.parts.kind].sameLoad && first) {
    part.plannedLoadGrams = first.plannedLoadGrams;
  }
  return withParts(technique, [...technique.parts.items, part]);
}

/** Removes a part; the first one never (to take the parts off, "Sem partes"). */
export function removePartAt(technique: Technique, index: number): Technique {
  if (technique.parts === null || index <= 0 || index >= technique.parts.items.length) {
    return technique;
  }
  return withParts(
    technique,
    technique.parts.items.filter((_, i) => i !== index),
  );
}

/** Changes the planned or done numbers of a part. */
export function setPartValues(
  technique: Technique,
  index: number,
  patch: Partial<Omit<Part, 'completedAt'>>,
): Technique {
  if (technique.parts === null || !technique.parts.items[index]) return technique;
  return withParts(
    technique,
    technique.parts.items.map((part, i) => (i === index ? { ...part, ...patch } : part)),
  );
}

export function setPauseSeconds(technique: Technique, seconds: number | null): Technique {
  if (technique.parts === null) return technique;
  return { ...technique, parts: { ...technique.parts, pauseSeconds: seconds } };
}

/** Records a part as done; a part already done is left alone (double tap). */
export function completePartAt(
  technique: Technique,
  index: number,
  values: { loadGrams: number | null; reps: number | null },
  now: number,
): Technique {
  const part = technique.parts?.items[index];
  if (!technique.parts || !part || part.completedAt !== null) return technique;
  return withParts(
    technique,
    technique.parts.items.map((item, i) =>
      i === index
        ? { ...item, loadGrams: values.loadGrams, reps: values.reps, completedAt: now }
        : item,
    ),
  );
}

/** Keeps only the done parts: a set ended before its last part. */
export function dropPendingParts(technique: Technique): Technique {
  if (technique.parts === null) return technique;
  return withParts(
    technique,
    technique.parts.items.filter((part) => part.completedAt !== null),
  );
}

/** In a same-load technique a new load goes to every part not done yet. */
export function sameLoadFollows(technique: Technique, loadGrams: number | null): Technique {
  if (technique.parts === null || !PARTS[technique.parts.kind].sameLoad) return technique;
  return withParts(
    technique,
    technique.parts.items.map((part) =>
      part.completedAt === null ? { ...part, plannedLoadGrams: loadGrams } : part,
    ),
  );
}

/** Turns an extra on (with no number) or off. */
export function toggleExtra(technique: Technique | null, kind: ExtraKind): Technique | null {
  const base = technique ?? EMPTY_TECHNIQUE;
  const has = base.extras.some((extra) => extra.kind === kind);
  const extras = has
    ? base.extras.filter((extra) => extra.kind !== kind)
    : [...base.extras, { kind, plannedAmount: null, amount: null }];
  return orNull({ ...base, extras });
}

export function setExtraAmount(
  technique: Technique | null,
  kind: ExtraKind,
  field: 'plannedAmount' | 'amount',
  value: number | null,
): Technique | null {
  if (!technique) return technique;
  return {
    ...technique,
    extras: technique.extras.map((extra) =>
      extra.kind === kind ? { ...extra, [field]: value } : extra,
    ),
  };
}

function defaultWay(kind: WayKind): Way {
  if (kind === 'tempo') return { kind, tempo: [...DEFAULT_TEMPO] };
  if (kind === 'super_slow') return { kind, tempo: [...SUPER_SLOW_TEMPO] };
  return { kind, seconds: WAY_DEFAULT_SECONDS };
}

/** Turns a way on (with its default) or off. */
export function toggleWay(technique: Technique | null, kind: WayKind): Technique | null {
  const base = technique ?? EMPTY_TECHNIQUE;
  const has = base.ways.some((way) => way.kind === kind);
  const ways = has
    ? base.ways.filter((way) => way.kind !== kind)
    : [...base.ways, defaultWay(kind)];
  return orNull({ ...base, ways });
}

export function setWayValue(technique: Technique | null, way: Way): Technique | null {
  if (!technique) return technique;
  return {
    ...technique,
    ways: technique.ways.map((item) => (item.kind === way.kind ? way : item)),
  };
}
