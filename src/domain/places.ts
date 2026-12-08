import { formatIsoDayMonth } from './dates';
import { normalizeText } from './text';

/** The key of "Sem local" wherever a place is chosen by a string (the sheet, the row of the evolution). Ids are UUIDs, never this. */
export const NO_PLACE_KEY = 'none';

/** "Sem local": the choice, in the sheet of the place and in the row of the evolution. */
export const NO_PLACE_LABEL = 'Sem local';

/** The longest name a place takes. */
export const PLACE_NAME_MAX = 40;

export const PLACE_NAME_EMPTY = 'Informe o nome do local.';
export const PLACE_NAME_TAKEN = 'Já existe um local com esse nome.';
export const PLACE_NAME_LONG = `Use até ${PLACE_NAME_MAX} caracteres.`;

/**
 * The place of a workout where its name goes: its name, or "Sem local", capitalised like a name
 * (mockup 189, option 1). Inside a sentence the words stay lowercase ("primeira vez sem local").
 */
export function placeLabel(name: string | null): string {
  return name ?? NO_PLACE_LABEL;
}

/** `placeId`, or NO_PLACE_KEY for none. */
export function placeKey(placeId: string | null): string {
  return placeId ?? NO_PLACE_KEY;
}

/** The place id a key stands for: null for NO_PLACE_KEY. */
export function placeIdOf(key: string): string | null {
  return key === NO_PLACE_KEY ? null : key;
}

/**
 * What is wrong with a new name: PLACE_NAME_EMPTY when it is blank, PLACE_NAME_LONG past
 * PLACE_NAME_MAX characters, PLACE_NAME_TAKEN when it equals one of `takenNames` after
 * normalizeText; null when it can be saved.
 */
export function placeNameError(name: string, takenNames: readonly string[]): string | null {
  const normalized = normalizeText(name);
  if (normalized === '') return PLACE_NAME_EMPTY;
  if (name.length > PLACE_NAME_MAX) return PLACE_NAME_LONG;
  if (takenNames.some((taken) => normalizeText(taken) === normalized)) return PLACE_NAME_TAKEN;
  return null;
}

/** "12 treinos · último em 30/11", "1 treino · último em 24/11"; "nenhum treino" with none (the list of places only). */
export function workoutCountLine(count: number, lastWorkoutDate: string | null): string {
  if (count === 0 || lastWorkoutDate === null) return 'nenhum treino';
  const noun = count === 1 ? 'treino' : 'treinos';
  return `${count} ${noun} · último em ${formatIsoDayMonth(lastWorkoutDate)}`;
}
