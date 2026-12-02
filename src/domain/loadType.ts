/** How a load is written: the weight of the whole bar or machine, or the weight of each side. */
export type LoadType = 'total' | 'per_side';

/** The heaviest load a set records: 999,9 kg. */
export const MAX_LOAD_GRAMS = 999_900;

/** How the screens name each type: the selector of the card. */
export const LOAD_TYPE_WORDS: Record<LoadType, string> = {
  total: 'peso total',
  per_side: 'cada lado',
};

/**
 * The same weight written the other way: twice a side (never above MAX_LOAD_GRAMS), or half of a
 * total rounded to 100 g, a half 50 g going up (17,5 kg → 8,8 kg). The same type gives `grams` back.
 * Every load of the app is a multiple of 100 g, so a half falls between two values only when the
 * load ends in 50 g.
 */
export function convertLoad(grams: number, from: LoadType, to: LoadType): number {
  if (from === to) return grams;
  if (from === 'per_side') return Math.min(grams * 2, MAX_LOAD_GRAMS);
  return Math.round(grams / 200) * 100;
}

/** The load the work counts: a side twice. Never capped: it is not a number anyone types. */
export function workLoadGrams(grams: number, loadType: LoadType): number {
  return loadType === 'per_side' ? grams * 2 : grams;
}
