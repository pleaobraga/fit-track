import { inArray } from 'drizzle-orm';

import { MAX_PAUSE_SECONDS, MIN_PAUSE_SECONDS } from '@/domain/techniques/catalog';
import type { PauseDefaults } from '@/domain/techniques/types';
import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from '@/theme/themes';

import { settings } from '../schema';
import type { Db } from '../types';

export type Settings = {
  secondsPerSet: number;
  defaultRestSeconds: number;
  loadStepGrams: number;
  theme: ThemeId;
  /** The short pause of each technique that has one, in seconds (Configurações › Pausa curta). */
  restPauseSeconds: number;
  myoRepsSeconds: number;
  clusterSeconds: number;
};

export const DEFAULT_SETTINGS: Settings = {
  secondsPerSet: 60,
  defaultRestSeconds: 120,
  loadStepGrams: 2500,
  theme: DEFAULT_THEME_ID,
  restPauseSeconds: 15,
  myoRepsSeconds: 10,
  clusterSeconds: 20,
};

const PAUSE_KEYS = new Set<keyof Settings>([
  'restPauseSeconds',
  'myoRepsSeconds',
  'clusterSeconds',
]);

/** The short pauses as `pauseSecondsOf` wants them. */
export function pauseDefaults(value: Settings): PauseDefaults {
  return {
    rest_pause: value.restPauseSeconds,
    myo_reps: value.myoRepsSeconds,
    cluster: value.clusterSeconds,
  };
}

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
    if (!Number.isFinite(value)) continue;
    if (PAUSE_KEYS.has(key) && (value < MIN_PAUSE_SECONDS || value > MAX_PAUSE_SECONDS)) continue;
    result[key] = value;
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
