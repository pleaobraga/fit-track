import { inArray } from 'drizzle-orm';

import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from '@/theme/themes';

import { settings } from '../schema';
import type { Db } from '../types';

export type Settings = {
  secondsPerSet: number;
  defaultRestSeconds: number;
  loadStepGrams: number;
  theme: ThemeId;
};

export const DEFAULT_SETTINGS: Settings = {
  secondsPerSet: 60,
  defaultRestSeconds: 120,
  loadStepGrams: 2500,
  theme: DEFAULT_THEME_ID,
};

type NumericSettingKey = Exclude<keyof Settings, 'theme'>;

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];

/** Returns the stored settings; missing keys (and unreadable values) fall back to the defaults. */
export function getSettings(db: Db): Settings {
  const rows = db.select().from(settings).where(inArray(settings.key, SETTING_KEYS)).all();
  const result: Settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key === 'theme') {
      if (isThemeId(row.value)) result.theme = row.value;
      continue;
    }
    const key = row.key as NumericSettingKey;
    const value = Number(row.value);
    if (Number.isFinite(value)) result[key] = value;
  }
  return result;
}

/** Writes only the keys present in `patch`, one row per key. */
export function updateSettings(db: Db, patch: Partial<Settings>): void {
  const now = Date.now();
  db.transaction((tx) => {
    for (const key of SETTING_KEYS) {
      const value = patch[key];
      if (value === undefined) continue;
      tx.insert(settings)
        .values({ key, value: String(value), createdAt: now, updatedAt: now })
        .onConflictDoUpdate({ target: settings.key, set: { value: String(value), updatedAt: now } })
        .run();
    }
  });
}
