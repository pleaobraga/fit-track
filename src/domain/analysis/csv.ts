import { formatIsoDate } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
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
];

const BOM = '\uFEFF';
const NEEDS_QUOTES = /[;"\r\n]/u;
const FORMULA_START = /^[=+\-@]/u;

/** A typed name as a text cell: a spreadsheet would run a leading = + - @ as a formula. */
function textCell(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value;
}

/** The `local` cell of a workout without a place. */
const CSV_NO_PLACE = 'sem local';

/**
 * Header plus one row per done set, newest workout first, sets in list order. A session already
 * has a done work set; its done warm-up sets are written too, with the kind in the `tipo` column.
 * The `local` column is the name of the workout's place, or "sem local": data, so it keeps the
 * lowercase of the first exports (the screens write "Sem local", mockup 189).
 */
export function csvTable(sessions: readonly ExerciseSession[], exerciseName: string): string[][] {
  const newestFirst = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const rows: string[][] = [[...CSV_HEADER]];
  for (const session of newestFirst) {
    session.sets.forEach((set, index) => {
      rows.push([
        formatIsoDate(session.date),
        textCell(session.routineName),
        textCell(session.variationLabel),
        textCell(session.placeName ?? CSV_NO_PLACE),
        String(session.position),
        textCell(exerciseName),
        String(index + 1),
        set.kind === 'warmup' ? 'aquecimento' : 'trabalho',
        formatLoad(set.loadGrams),
        set.loadType === 'per_side' ? 'cada_lado' : 'total',
        set.reps === null ? '' : String(set.reps),
        set.seconds === null ? '' : String(set.seconds),
      ]);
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
