import { parseTechnique } from '@/domain/techniques/codec';
import type { Technique } from '@/domain/techniques/types';

/**
 * A row read with `workout_sets.technique` as text, with it parsed, so no screen parses JSON. Every
 * query that counts work or picks a heaviest set reads its rows through this.
 */
export function withTechnique<T extends { technique: string | null }>(
  row: T,
): Omit<T, 'technique'> & { technique: Technique | null } {
  return { ...row, technique: parseTechnique(row.technique) };
}
