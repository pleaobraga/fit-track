import { formatIsoDate } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import { EXTRAS } from '@/domain/techniques/catalog';
import { techniqueNames } from '@/domain/techniques/text';
import type { Technique } from '@/domain/techniques/types';
import { normalizeText } from '@/domain/text';

import type { ExerciseSession } from './evolution';

export const CSV_HEADER: readonly string[] = [
  'data',
  'ficha',
  'variacao',
  'local',
  'posicao_no_treino',
  'exercicio',
  'serie',
  'tipo',
  'carga_kg',
  'tipo_carga',
  'repeticoes',
  'tempo_s',
  // Techniques (09/12/2026): a set in parts is one row per part; the extras on its last row.
  'tecnica',
  'parte',
  'extra',
];

const BOM = '\uFEFF';
const NEEDS_QUOTES = /[;"\r\n]/u;
const FORMULA_START = /^[=+\-@]/u;

/** A typed name as a text cell: a spreadsheet would run a leading = + - @ as a formula. */
function textCell(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value;
}

/** "2 parciais, 15 s isometria no fim": the extras noted of a set. */
function extrasCell(technique: Technique | null): string {
  return (technique?.extras ?? [])
    .filter((extra) => extra.amount !== null)
    .map((extra) =>
      extra.kind === 'isometric'
        ? `${extra.amount} s ${EXTRAS[extra.kind].word}`
        : `${extra.amount} ${EXTRAS[extra.kind].word}`,
    )
    .join(', ');
}

/** The `local` cell of a workout without a place. */
const CSV_NO_PLACE = 'sem local';

/**
 * Header plus one row per done set, newest workout first, sets in list order. A session already
 * has a done work set; its done warm-up sets are written too, with the kind in the `tipo` column.
 * The `local` column is the name of the workout's place, or "sem local": data, so it keeps the
 * lowercase of the first exports (the screens write "Sem local", mockup 189). A set in parts is one
 * row per done part, the set number repeated and the part numbered from 1 in `parte`; its technique
 * goes in `tecnica` and its extras in `extra` of its last row. A plain set leaves the three empty.
 */
export function csvTable(sessions: readonly ExerciseSession[], exerciseName: string): string[][] {
  const newestFirst = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const rows: string[][] = [[...CSV_HEADER]];
  for (const session of newestFirst) {
    session.sets.forEach((set, index) => {
      const technique = set.technique ?? null;
      const row = (loadGrams: number, reps: number | null, part: string, extra: string) => [
        formatIsoDate(session.date),
        textCell(session.routineName),
        textCell(session.variationLabel),
        textCell(session.placeName ?? CSV_NO_PLACE),
        String(session.position),
        textCell(exerciseName),
        String(index + 1),
        set.kind === 'warmup' ? 'aquecimento' : 'trabalho',
        formatLoad(loadGrams),
        set.loadType === 'per_side' ? 'cada_lado' : 'total',
        reps === null ? '' : String(reps),
        set.seconds === null ? '' : String(set.seconds),
        techniqueNames([technique]),
        part,
        extra,
      ];
      const parts = (technique?.parts?.items ?? []).filter((item) => item.completedAt !== null);
      if (parts.length === 0) {
        rows.push(row(set.loadGrams, set.reps, '', extrasCell(technique)));
        return;
      }
      parts.forEach((part, partIndex) => {
        const last = partIndex === parts.length - 1;
        rows.push(
          row(
            part.loadGrams ?? set.loadGrams,
            part.reps,
            String(partIndex + 1),
            last ? extrasCell(technique) : '',
          ),
        );
      });
    });
  }
  return rows;
}

function csvField(value: string): string {
  return NEEDS_QUOTES.test(value) ? `"${value.replace(/"/gu, '""')}"` : value;
}

/** UTF-8 BOM, ";" between fields, CRLF after every row; fields quoted when needed. */
export function toCsv(table: readonly (readonly string[])[]): string {
  return BOM + table.map((row) => `${row.map(csvField).join(';')}\r\n`).join('');
}

/** "supino-reto-2026-12-01.csv": the exercise name as a lower-case, accent-free slug plus the day. */
export function csvFileName(exerciseName: string, today: string): string {
  const slug = normalizeText(exerciseName)
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '');
  return `${slug === '' ? 'exercicio' : slug}-${today}.csv`;
}
