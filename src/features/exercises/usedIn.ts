import { variationLabel } from '@/domain/routines/recurrence';

export type Usage = { routineName: string; variationLabels: string[] };

/** "A1", "A1 e A2" or "A1, A2 e A3". */
function joinLabels(labels: string[]): string {
  const last = labels[labels.length - 1];
  if (labels.length < 2 || last === undefined) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} e ${last}`;
}

/**
 * Splits one "Usado em" line into the routine name (shown in bold) and the rest. A routine
 * with a single variation has no detail; otherwise the detail names the variations that use
 * the exercise.
 */
export function describeUsage({ routineName, variationLabels }: Usage): {
  routineName: string;
  detail: string;
} {
  const [only] = variationLabels;
  const isSingleVariationRoutine =
    variationLabels.length === 1 && only === variationLabel(routineName, 0, 1, null);
  if (isSingleVariationRoutine || variationLabels.length === 0) return { routineName, detail: '' };

  const word = variationLabels.length === 1 ? 'variação' : 'variações';
  return { routineName, detail: ` (${word} ${joinLabels(variationLabels)})` };
}
