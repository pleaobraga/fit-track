import { cleanName, normalizeText } from './text';

export type MachineSetting = { name: string; value: string };

/**
 * What the sheet shows: the list; whether it is the default shown in a place that never saved its own;
 * and whether the place was left empty on purpose (its own list is empty: nothing shows, not even the default).
 */
export type ShownSettings = {
  settings: MachineSetting[];
  fromDefault: boolean;
  leftEmpty: boolean;
};

/** The two adjustments a machine with nothing noted is offered (mockup 39, frame 8). */
export const OFFERED_SETTING_NAMES: readonly string[] = ['Altura do banco', 'Encosto'];
/**
 * Whether the value of a setting with this name is typed on the numeric keyboard: the two offered
 * names, whatever their case, accents or spaces at the ends (a row the person named "encosto" too).
 * The value is still stored as typed.
 */
export function usesNumericKeyboard(name: string): boolean {
  const key = normalizeText(name);
  return OFFERED_SETTING_NAMES.some((offered) => normalizeText(offered) === key);
}

export const SETTING_NAME_MAX = 30;
export const SETTING_VALUE_MAX = 20;

/**
 * The first setting past a limit, as the field and the message a save refuses it with: a name past
 * SETTING_NAME_MAX, a value past SETTING_VALUE_MAX; null when every one fits. Give it cleaned settings.
 */
export function settingsLengthError(
  list: readonly MachineSetting[],
): { field: 'name' | 'value'; message: string } | null {
  for (const { name, value } of list) {
    if (name.length > SETTING_NAME_MAX) {
      return { field: 'name', message: `Use até ${SETTING_NAME_MAX} caracteres.` };
    }
    if (value.length > SETTING_VALUE_MAX) {
      return { field: 'value', message: `Use até ${SETTING_VALUE_MAX} caracteres.` };
    }
  }
  return null;
}

/**
 * The list of a workout: without place, the default, never marked. In a place: its own list when it saved
 * one (`own` not null); an empty own list is the place left empty (`leftEmpty`, nothing shown); a place
 * that never saved (`own` null) shows the default, marked `fromDefault` when the default has anything.
 */
export function shownSettings(input: {
  placeId: string | null;
  /** The place's own list; null when it never saved one. Ignored without place. */
  own: readonly MachineSetting[] | null;
  defaults: readonly MachineSetting[];
}): ShownSettings {
  const { placeId, own, defaults } = input;
  if (placeId === null) {
    return { settings: [...defaults], fromDefault: false, leftEmpty: false };
  }
  if (own !== null) {
    return { settings: [...own], fromDefault: false, leftEmpty: own.length === 0 };
  }
  return { settings: [...defaults], fromDefault: defaults.length > 0, leftEmpty: false };
}

/** Names and values with cleanName; a row whose name or value is then empty is dropped. Order kept. */
export function cleanSettings(list: readonly MachineSetting[]): MachineSetting[] {
  const cleaned: MachineSetting[] = [];
  for (const setting of list) {
    const name = cleanName(setting.name);
    const value = cleanName(setting.value);
    if (name !== '' && value !== '') cleaned.push({ name, value });
  }
  return cleaned;
}

/**
 * What saving writes; null leaves it alone. `place`: the place's own list, [] being the place left empty.
 * `default`: the default's list, [] deleting it (the default is never stored empty).
 */
export type SettingsWrites = { place: MachineSetting[] | null; default: MachineSetting[] | null };

export function settingsWrites(input: {
  placeId: string | null;
  hasDefault: boolean;
  /** The place has a list of its own (maybe empty). Ignored without place. */
  hasOwn: boolean;
  edited: readonly MachineSetting[];
}): SettingsWrites {
  const { placeId, hasDefault, hasOwn, edited } = input;
  const cleaned = cleanSettings(edited);
  if (placeId === null) return { place: null, default: cleaned };
  if (cleaned.length > 0) {
    // With no default yet (never noted, or cleared without a place), the list also becomes the default,
    // even when the place already had its own (ruling).
    return { place: cleaned, default: hasDefault ? null : cleaned };
  }
  // Nothing left: a place that showed something is left empty on purpose, even with a default; a
  // place that showed nothing is not marked, so a default noted later elsewhere still reaches it.
  if (hasOwn || hasDefault) return { place: [], default: null };
  return { place: null, default: null };
}

/** One row of the sheet in edit mode. A stored or offered name is plain text; a new one is a field. */
export type SettingDraft = {
  key: string;
  name: string;
  value: string;
  fixedName: boolean;
  removable: boolean;
};

const DRAFT_KEY = /^s(\d+)$/u;

function draftKey(index: number): string {
  return `s${index}`;
}

/**
 * The rows the edit mode opens with: the list shown, each removable, with fixed names; with nothing
 * shown (nothing noted, or a place left empty), the two offered names (fixed, not removable) and one
 * blank row for a name of its own.
 */
export function draftsFor(shown: ShownSettings): SettingDraft[] {
  if (shown.settings.length > 0) {
    return shown.settings.map((setting, index) => ({
      key: draftKey(index),
      name: setting.name,
      value: setting.value,
      fixedName: true,
      removable: true,
    }));
  }
  const offered: SettingDraft[] = OFFERED_SETTING_NAMES.map((name, index) => ({
    key: draftKey(index),
    name,
    value: '',
    fixedName: true,
    removable: false,
  }));
  return [
    ...offered,
    {
      key: draftKey(offered.length),
      name: '',
      value: '',
      fixedName: false,
      removable: true,
    },
  ];
}

/** A blank row for "Adicionar ajuste", with a key no row of `drafts` has. */
export function newDraft(drafts: readonly SettingDraft[]): SettingDraft {
  let next = 0;
  for (const draft of drafts) {
    const match = DRAFT_KEY.exec(draft.key);
    if (match?.[1] !== undefined) next = Math.max(next, Number(match[1]) + 1);
  }
  return { key: draftKey(next), name: '', value: '', fixedName: false, removable: true };
}

/** The rows as settings to save: cleanSettings of their names and values. */
export function draftsToSettings(drafts: readonly SettingDraft[]): MachineSetting[] {
  return cleanSettings(drafts.map(({ name, value }) => ({ name, value })));
}

/** The line under "Ajustes do aparelho" in the exercise menu. */
export function settingsSummary(shown: ShownSettings, atPlace: boolean): string {
  const count = shown.settings.length;
  if (shown.leftEmpty) return 'nenhum ajuste neste local';
  if (count === 0) return 'nenhum ajuste anotado';
  const noun = count === 1 ? 'ajuste' : 'ajustes';
  if (shown.fromDefault) return `${count} ${noun} do padrão`;
  if (atPlace) return `${count} ${noun} neste local`;
  return `${count} ${noun}`;
}
