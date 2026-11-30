import { variationLabel } from '@/domain/routines/recurrence';
import type { RoutineDraft, SetDraft } from '@/domain/routines/types';

export type ValidationError = { field: string; message: string };

const MAX_REST_DAYS = 30;

export function countSets(sets: SetDraft[]): { warmup: number; work: number } {
  const warmup = sets.filter((set) => set.kind === 'warmup').length;
  return { warmup, work: sets.length - warmup };
}

/** Describes sets as "1 aquec. + 3 trab."; empty when there are none. */
export function describeSets(sets: SetDraft[]): string {
  const { warmup, work } = countSets(sets);
  const parts: string[] = [];
  if (warmup > 0) parts.push(`${warmup} aquec.`);
  if (work > 0) parts.push(`${work} trab.`);
  return parts.join(' + ');
}

/** Muscle group names without repeats, in order of appearance. */
export function routineGroups(draft: RoutineDraft): string[] {
  const groups = new Set<string>();
  for (const variation of draft.variations) {
    for (const exercise of variation.exercises) groups.add(exercise.groupName);
  }
  return [...groups];
}

export function validateRoutine(draft: RoutineDraft): ValidationError[] {
  const errors: ValidationError[] = [];
  if (draft.name.trim() === '') {
    errors.push({ field: 'name', message: 'Informe o nome da ficha.' });
  }
  if (draft.variations.length === 0) {
    errors.push({ field: 'variations', message: 'A ficha precisa de pelo menos uma variação.' });
  }
  draft.variations.forEach((variation, index) => {
    const label = variationLabel(draft.name, index, draft.variations.length);
    if (variation.exercises.length === 0) {
      errors.push({ field: 'variations', message: `A variação ${label} está sem exercícios.` });
    }
    for (const exercise of variation.exercises) {
      if (exercise.sets.length === 0) {
        errors.push({
          field: 'variations',
          message: `${exercise.exerciseName}, na variação ${label}, está sem séries.`,
        });
      }
    }
  });
  const { recurrence } = draft;
  if (recurrence.type === 'weekdays' && recurrence.weekdays.length === 0) {
    errors.push({ field: 'recurrence', message: 'Marque pelo menos um dia da semana.' });
  }
  if (
    recurrence.type === 'rest_days' &&
    (recurrence.restDays < 0 || recurrence.restDays > MAX_REST_DAYS)
  ) {
    errors.push({ field: 'recurrence', message: 'O descanso deve ficar entre 0 e 30 dias.' });
  }
  return errors;
}
