import { EXTRAS, PARTS, WAYS } from './catalog';
import { pauseSecondsOf } from './summary';
import type { Part, PauseDefaults, Technique, Way } from './types';

/** "1ª parte", "3ª parte". */
export function ordinalPart(index: number): string {
  return `${index + 1}ª parte`;
}

/**
 * The question before a set with done parts becomes a warm-up (mockup 252 · opção 1): "Aquecimento
 * não tem técnica. O rest-pause e as 2 partes já feitas saem desta série."; null with no part done.
 */
export function warmupQuestion(technique: Technique | null): string | null {
  const parts = technique?.parts;
  if (!parts) return null;
  const done = parts.items.filter((part) => part.completedAt !== null).length;
  if (done === 0) return null;
  const info = PARTS[parts.kind];
  const article = info.article === 'a' ? 'A' : 'O';
  const partsDone = done === 1 ? 'a 1 parte já feita' : `as ${done} partes já feitas`;
  return `Aquecimento não tem técnica. ${article} ${info.word} e ${partsDone} saem desta série.`;
}

/**
 * The parts a set ended with 0 repetitions leaves out, by their ordinals (mockup 243 · Tela 3):
 * "sem a 4ª parte", "sem a 3ª e a 4ª parte", "sem as 3 últimas partes"; "" for none.
 */
export function partsLeftOut(ordinals: readonly number[]): string {
  if (ordinals.length === 0) return '';
  if (ordinals.length === 1) return `sem a ${ordinals[0]}ª parte`;
  if (ordinals.length === 2) return `sem a ${ordinals[0]}ª e a ${ordinals[1]}ª parte`;
  return `sem as ${ordinals.length} últimas partes`;
}

const partReps = (part: Part, side: 'planned' | 'done') =>
  side === 'planned' ? part.plannedReps : part.completedAt === null ? null : part.reps;

/**
 * The repetitions of the parts, "10+4+3", and the first extra after a space, "10+4+3 +2" (the
 * closed row of Séries previstas, mockup 228). `done` writes only the parts done.
 */
export function partsLine(technique: Technique, side: 'planned' | 'done'): string {
  const items = technique.parts?.items ?? [];
  const shown = side === 'done' ? items.filter((part) => part.completedAt !== null) : items;
  const reps = shown.map((part) => {
    const value = partReps(part, side);
    return value === null ? '–' : String(value);
  });
  const extra = technique.extras.find((item) =>
    side === 'planned' ? item.plannedAmount !== null : item.amount !== null,
  );
  const amount = extra ? (side === 'planned' ? extra.plannedAmount : extra.amount) : null;
  // The isometric hold is seconds, with the unit (mockup 253 · opção 1).
  const unit = extra?.kind === 'isometric' ? ' s' : '';
  const tail = amount === null ? '' : ` +${amount}${unit}`;
  return `${reps.join('+')}${tail}`;
}

/** "pico de contração 2 s", "cadência 3-0-1-0". */
export function wayText(way: Way): string {
  const word = WAYS[way.kind].word;
  if ('tempo' in way) {
    return way.kind === 'super_slow' ? word : `${word} ${way.tempo.join('-')}`;
  }
  return `${word} ${way.seconds} s`;
}

/** The ways of a set, on the technique line of the set card. */
export function waysText(ways: readonly Way[]): string {
  return ways.map(wayText).join(' · ');
}

/**
 * The forms of the ways on the technique line, longest first (mockup 254 · opção 1): every way, then
 * each shorter prefix with how many ways it leaves out ("+N"), down to the first way alone.
 */
export function waysCandidates(ways: readonly Way[]): { text: string; more: number }[] {
  return ways.map((_, index) => {
    const count = ways.length - index;
    return { text: waysText(ways.slice(0, count)), more: ways.length - count };
  });
}

/**
 * The line under a set of Séries previstas (mockup 228): "rest-pause · 15 s · pico de contração 2 s ·
 * + parciais"; a technique with no pause says its parts: "drop set · 3 partes".
 */
export function techniqueLine(technique: Technique, defaults: PauseDefaults): string {
  const pieces: string[] = [];
  if (technique.parts) {
    pieces.push(PARTS[technique.parts.kind].word);
    const pause = pauseSecondsOf(technique.parts, defaults);
    const count = technique.parts.items.length;
    pieces.push(pause > 0 ? `${pause} s` : `${count} ${count === 1 ? 'parte' : 'partes'}`);
  }
  for (const way of technique.ways) pieces.push(wayText(way));
  for (const extra of technique.extras) pieces.push(`+ ${EXTRAS[extra.kind].word}`);
  return pieces.join(' · ');
}

/**
 * What an exercise card writes after its count (mockup 232): the parts techniques of its sets, each
 * once, "rest-pause, drop set"; with none, the extras and ways. Empty with no technique.
 */
export function techniqueNames(techniques: readonly (Technique | null)[]): string {
  return techniqueNameList(techniques).join(', ');
}

/** The names `techniqueNames` joins, each once, in order. */
export function techniqueNameList(techniques: readonly (Technique | null)[]): string[] {
  const parts: string[] = [];
  const others: string[] = [];
  const add = (list: string[], word: string) => {
    if (!list.includes(word)) list.push(word);
  };
  for (const technique of techniques) {
    if (!technique) continue;
    if (technique.parts) add(parts, PARTS[technique.parts.kind].word);
    for (const extra of technique.extras) add(others, EXTRAS[extra.kind].word);
    for (const way of technique.ways) add(others, WAYS[way.kind].word);
  }
  return parts.length > 0 ? parts : others;
}

/**
 * The forms of the names on the exercise card, longest first (mockup 255 · Tela 2): all of them,
 * then the first ones and "e mais N" for the others, down to the first name alone.
 */
export function namesCandidates(names: readonly string[]): string[] {
  return names.map((_, index) => {
    const count = names.length - index;
    const left = names.length - count;
    const shown = names.slice(0, count).join(', ');
    return left === 0 ? shown : `${shown} e mais ${left}`;
  });
}

/**
 * How a change of technique is said between two times of the same set (mockups 236 and 238): "com
 * rest-pause", "sem drop set", "drop set no lugar de rest-pause"; with the parts unchanged, an extra
 * or a way that came in or went out. Null when nothing a person would call a change happened (a
 * pause, an amount or seconds that differ).
 */
export function changeWords(before: Technique | null, after: Technique | null): string | null {
  const a = before?.parts?.kind ?? null;
  const b = after?.parts?.kind ?? null;
  if (a !== b) {
    if (a === null && b !== null) return `com ${PARTS[b].word}`;
    if (b === null && a !== null) return `sem ${PARTS[a].word}`;
    if (a !== null && b !== null) return `${PARTS[b].word} no lugar de ${PARTS[a].word}`;
  }
  const extrasBefore = new Set((before?.extras ?? []).map((extra) => extra.kind));
  const extrasAfter = new Set((after?.extras ?? []).map((extra) => extra.kind));
  for (const kind of extrasAfter) if (!extrasBefore.has(kind)) return `com ${EXTRAS[kind].word}`;
  for (const kind of extrasBefore) if (!extrasAfter.has(kind)) return `sem ${EXTRAS[kind].word}`;
  const waysBefore = new Set((before?.ways ?? []).map((way) => way.kind));
  const waysAfter = new Set((after?.ways ?? []).map((way) => way.kind));
  for (const kind of waysAfter) if (!waysBefore.has(kind)) return `com ${WAYS[kind].word}`;
  for (const kind of waysBefore) if (!waysAfter.has(kind)) return `sem ${WAYS[kind].word}`;
  return null;
}

/** Whether the shape of a technique differs (kind, number of parts, extras or ways put or taken). */
export function shapeChanged(before: Technique | null, after: Technique | null): boolean {
  if (changeWords(before, after) !== null) return true;
  return (before?.parts?.items.length ?? 0) !== (after?.parts?.items.length ?? 0);
}
