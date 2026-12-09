import { EXTRAS, PARTS } from './catalog';
import type { Extra, Technique } from './types';

/**
 * One narrow column of a set in a table of sets (mockups 233 and 238): a part, by its index, or an
 * extra. A plain set has none and keeps its one column.
 */
export type SubColumn = { kind: 'part'; index: number } | { kind: 'extra'; extra: Extra };

/** The narrow columns of a set: one per part, then one per extra. Ways are not in the tables. */
export function subColumns(technique: Technique | null | undefined): SubColumn[] {
  if (!technique) return [];
  const parts = (technique.parts?.items ?? []).map((_, index): SubColumn => ({
    kind: 'part',
    index,
  }));
  const extras = technique.extras.map((extra): SubColumn => ({ kind: 'extra', extra }));
  // Extras with no parts still need the set's own column first.
  if (parts.length === 0 && extras.length > 0) return [{ kind: 'part', index: -1 }, ...extras];
  return [...parts, ...extras];
}

/** An extra's two cells: its short name, and "+2" ("15 s" for the isometric hold); null when not noted. */
export function extraCells(
  extra: Extra,
  amount: number | null,
): { name: string; amount: string | null } {
  return {
    name: EXTRAS[extra.kind].short,
    amount: amount === null ? null : extra.kind === 'isometric' ? `${amount} s` : `+${amount}`,
  };
}

/** "Trab. 1 · drop set": a set in parts says its technique beside its name. */
export function setTitle(label: string, technique: Technique | null | undefined): string {
  const kind = technique?.parts?.kind;
  return kind ? `${label} · ${PARTS[kind].word}` : label;
}
