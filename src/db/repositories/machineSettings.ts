import { and, eq, isNull } from 'drizzle-orm';

import {
  settingsWrites,
  shownSettings,
  type MachineSetting,
  type ShownSettings,
} from '@/domain/machineSettings';

import { newId } from '../ids';
import { exercises, machineSettings } from '../schema';
import type { Db } from '../types';
import { assertPlaceExists } from './places';

/** The rows of an exercise at a place, or its default row (`placeId` null): never matched by a row id. */
function rowsOf(exerciseId: string, placeId: string | null) {
  return and(
    eq(machineSettings.exerciseId, exerciseId),
    placeId === null ? isNull(machineSettings.placeId) : eq(machineSettings.placeId, placeId),
  );
}

function isSetting(value: unknown): value is MachineSetting {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'name' in value &&
    typeof value.name === 'string' &&
    'value' in value &&
    typeof value.value === 'string'
  );
}

/**
 * The stored list. Anything but a list of { name, value } texts throws: a spoiled text must not turn into
 * an empty list, which would be read as "left empty on purpose".
 */
function parseSettings(text: string): MachineSetting[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The stored machine settings are not valid JSON.');
  }
  if (!Array.isArray(parsed) || !parsed.every(isSetting)) {
    throw new Error('The stored machine settings are not a list of settings.');
  }
  return parsed.map(({ name, value }) => ({ name, value }));
}

/** The list stored for the exercise at the place (null: the default), or null without such a row. */
function storedList(db: Db, exerciseId: string, placeId: string | null): MachineSetting[] | null {
  const row = db
    .select({ settings: machineSettings.settings })
    .from(machineSettings)
    .where(rowsOf(exerciseId, placeId))
    .get();
  return row ? parseSettings(row.settings) : null;
}

/** Whether the exercise has a row at the place (null: the default), whatever it holds. */
function hasRow(db: Db, exerciseId: string, placeId: string | null): boolean {
  return (
    db
      .select({ id: machineSettings.id })
      .from(machineSettings)
      .where(rowsOf(exerciseId, placeId))
      .get() !== undefined
  );
}

/** The settings a workout at `placeId` (null: without place) shows for the exercise, in order (shownSettings). */
export function getMachineSettings(
  db: Db,
  exerciseId: string,
  placeId: string | null,
): ShownSettings {
  const own = placeId === null ? null : storedList(db, exerciseId, placeId);
  // The default is read only when it is shown (no place, or a place without a list of its own): a
  // spoiled default must not hide the own list of a place.
  const defaults = placeId === null || own === null ? (storedList(db, exerciseId, null) ?? []) : [];
  return shownSettings({ placeId, own, defaults });
}

/** Replaces the row of the exercise at the place (null: the default) by the list, or only deletes it for null. */
function writeList(
  tx: Db,
  exerciseId: string,
  placeId: string | null,
  list: readonly MachineSetting[] | null,
  isDefault: boolean,
): void {
  if (list === null) return;
  tx.delete(machineSettings).where(rowsOf(exerciseId, placeId)).run();
  // The default is never stored empty: an empty list deletes it. A place's empty list stays ('[]').
  if (isDefault && list.length === 0) return;
  const now = Date.now();
  tx.insert(machineSettings)
    .values({
      id: newId(),
      createdAt: now,
      updatedAt: now,
      exerciseId,
      placeId,
      settings: JSON.stringify(list.map(({ name, value }) => ({ name, value }))),
    })
    .run();
}

/**
 * Saves what the sheet edited, all or nothing, by settingsWrites: a list for the place replaces its row
 * ('[]' stays, the place left empty); a list for the default replaces the default's row, and [] deletes it.
 * Error for an unknown exercise or place.
 */
export function saveMachineSettings(
  db: Db,
  input: { exerciseId: string; placeId: string | null; settings: readonly MachineSetting[] },
): void {
  const { exerciseId, placeId, settings } = input;
  db.transaction((tx) => {
    if (
      !tx.select({ id: exercises.id }).from(exercises).where(eq(exercises.id, exerciseId)).get()
    ) {
      throw new Error(`Exercise not found: ${exerciseId}`);
    }
    assertPlaceExists(tx, placeId);
    const writes = settingsWrites({
      placeId,
      hasDefault: hasRow(tx, exerciseId, null),
      hasOwn: placeId !== null && hasRow(tx, exerciseId, placeId),
      edited: settings,
    });
    writeList(tx, exerciseId, placeId, writes.place, false);
    writeList(tx, exerciseId, null, writes.default, true);
  });
}
