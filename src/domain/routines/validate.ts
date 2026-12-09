import {
  automaticVariationLabel,
  draftVariationLabels,
  VARIATION_NAME_MAX_LENGTH,
} from '@/domain/routines/recurrence';
import { MAX_SET_SECONDS, MIN_SET_SECONDS } from '@/domain/measure';
import type { RoutineDraft, RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { MAX_PAUSE_SECONDS, MIN_PAUSE_SECONDS } from '@/domain/techniques/catalog';
import { normalizeText } from '@/domain/text';

export type ValidationError = { field: string; message: string };

const MAX_REST_DAYS = 30;
const VARIATION_NAME_PREFIX = 'variationName:';

function pauseOutOfLimits(set: SetDraft): boolean {
  const seconds = set.technique?.parts?.pauseSeconds ?? null;
  if (seconds === null) return false;
  return !Number.isInteger(seconds) || seconds < MIN_PAUSE_SECONDS || seconds > MAX_PAUSE_SECONDS;
}

function plannedTimeOutOfLimits(seconds: number | null | undefined): boolean {
  if (seconds === null || seconds === undefined) return false;
  return !Number.isInteger(seconds) || seconds < MIN_SET_SECONDS || seconds > MAX_SET_SECONDS;
}

/** The form field of the name of the variation at `index`. */
export function variationNameField(index: number): string {
  return `${VARIATION_NAME_PREFIX}${index}`;
}

/** The variation index of a field made by `variationNameField`, or null for any other field. */
export function variationNameIndex(field: string): number | null {
  if (!field.startsWith(VARIATION_NAME_PREFIX)) return null;
  const digits = field.slice(VARIATION_NAME_PREFIX.length);
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

export function countSets(sets: { kind: SetDraft['kind'] }[]): { warmup: number; work: number } {
  const warmup = sets.filter((set) => set.kind === 'warmup').length;
  return { warmup, work: sets.length - warmup };
}

/** Describes sets as "1 aquec. + 3 trab."; empty when there are none. */
export function describeSets(sets: { kind: SetDraft['kind'] }[]): string {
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

/**
 * Errors of the names given to variations, each on the field of its variation. Two variations
 * with the same label are reported on the one with a typed name; when both have one, on the later.
 */
function validateVariationNames(draft: RoutineDraft, labels: string[]): ValidationError[] {
  const errors: ValidationError[] = [];
  draft.variations.forEach((variation, index) => {
    const name = variation.name ?? null;
    if (name === null) return;
    const field = variationNameField(index);
    if (name.trim() === '') {
      errors.push({ field, message: 'Dê um nome a esta variação.' });
    } else if (name.length > VARIATION_NAME_MAX_LENGTH) {
      errors.push({ field, message: `Use até ${VARIATION_NAME_MAX_LENGTH} caracteres.` });
    } else {
      const key = normalizeText(name);
      const clash = labels.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          normalizeText(other) === key &&
          (otherIndex < index || draft.variations[otherIndex]?.name == null),
      );
      if (clash) {
        errors.push({ field, message: 'Já existe uma variação com este nome nesta ficha.' });
      }
    }
  });
  return errors;
}

/**
 * The errors of the exercises of one list: none, an exercise without sets, a planned time out of the
 * limits. `variationLabel` null: the messages of a routine with one variation ("A ficha está sem exercícios.").
 */
export function validateExerciseList(
  exercises: readonly RoutineExerciseDraft[],
  variationLabel: string | null,
): ValidationError[] {
  const errors: ValidationError[] = [];
  const where = variationLabel === null ? '' : `, na variação ${variationLabel},`;
  if (exercises.length === 0) {
    errors.push({
      field: 'variations',
      message:
        variationLabel === null
          ? 'A ficha está sem exercícios.'
          : `A variação ${variationLabel} está sem exercícios.`,
    });
  }
  for (const exercise of exercises) {
    if (exercise.sets.length === 0) {
      errors.push({
        field: 'variations',
        message: `${exercise.exerciseName}${where} está sem séries.`,
      });
    }
    if (exercise.sets.some((set) => plannedTimeOutOfLimits(set.seconds))) {
      errors.push({
        field: 'variations',
        message: `${exercise.exerciseName}${where} tem um tempo previsto fora do limite.`,
      });
    }
    if (exercise.sets.some(pauseOutOfLimits)) {
      errors.push({
        field: 'variations',
        message: `${exercise.exerciseName}${where} tem uma pausa curta fora do limite.`,
      });
    }
  }
  return errors;
}

export function validateRoutine(draft: RoutineDraft): ValidationError[] {
  const errors: ValidationError[] = [];
  if (draft.name.trim() === '') {
    errors.push({ field: 'name', message: 'Informe o nome da ficha.' });
  }
  const labels = draftVariationLabels(draft);
  errors.push(...validateVariationNames(draft, labels));
  if (draft.variations.length === 0) {
    errors.push({ field: 'variations', message: 'A ficha precisa de pelo menos uma variação.' });
  }
  draft.variations.forEach((variation, index) => {
    // An emptied name is already reported on its own field; fall back to the automatic label here.
    const label =
      labels[index] || automaticVariationLabel(draft.name, index, draft.variations.length);
    // A routine with one variation has no variations to tell apart: the messages leave it out.
    const only = draft.variations.length === 1;
    errors.push(...validateExerciseList(variation.exercises, only ? null : label));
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
