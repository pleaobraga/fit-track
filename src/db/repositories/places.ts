import { desc, eq, inArray, ne } from 'drizzle-orm';

import { placeNameError } from '@/domain/places';
import { cleanName, normalizeText } from '@/domain/text';

import { newId } from '../ids';
import { machineSettings, places, workouts } from '../schema';
import { ValidationError, type Db } from '../types';
import { deletePlaceLists, placeListIds } from './placeRoutineRows';

export type Place = { id: string; name: string };

export type PlaceListItem = Place & {
  /** Ended workouts (completed or not) done there. */
  workoutCount: number;
  /** yyyy-mm-dd of the latest of them; null when none. */
  lastWorkoutDate: string | null;
};

const PLACE_NOT_AVAILABLE = 'Este local não está disponível.';

/**
 * Every place: by the date of its latest ended workout, newest first; the ones never trained
 * after, by normalized name.
 */
export function listPlaces(db: Db): PlaceListItem[] {
  const rows = db
    .select({ id: places.id, name: places.name, nameNormalized: places.nameNormalized })
    .from(places)
    .all();
  const ended = db
    .select({ placeId: workouts.placeId, date: workouts.date })
    .from(workouts)
    .where(ne(workouts.status, 'in_progress'))
    .all();

  const stats = new Map<string, { workoutCount: number; lastWorkoutDate: string }>();
  for (const { placeId, date } of ended) {
    if (placeId === null) continue;
    const current = stats.get(placeId);
    stats.set(placeId, {
      workoutCount: (current?.workoutCount ?? 0) + 1,
      lastWorkoutDate: current && current.lastWorkoutDate > date ? current.lastWorkoutDate : date,
    });
  }

  return rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      nameNormalized: row.nameNormalized,
      workoutCount: stats.get(row.id)?.workoutCount ?? 0,
      lastWorkoutDate: stats.get(row.id)?.lastWorkoutDate ?? null,
    }))
    .sort((a, b) => {
      if (a.lastWorkoutDate !== b.lastWorkoutDate) {
        if (a.lastWorkoutDate === null) return 1;
        if (b.lastWorkoutDate === null) return -1;
        return a.lastWorkoutDate < b.lastWorkoutDate ? 1 : -1;
      }
      return a.nameNormalized < b.nameNormalized ? -1 : a.nameNormalized > b.nameNormalized ? 1 : 0;
    })
    .map(({ id, name, workoutCount, lastWorkoutDate }) => ({
      id,
      name,
      workoutCount,
      lastWorkoutDate,
    }));
}

/** The name of every place except `exceptId`, to check a new name against. */
function namesTaken(tx: Db, exceptId: string | null): string[] {
  return tx
    .select({ id: places.id, name: places.name })
    .from(places)
    .all()
    .filter((row) => row.id !== exceptId)
    .map((row) => row.name);
}

/** The name cleaned (cleanName). ValidationError('name', PLACE_NAME_EMPTY | PLACE_NAME_LONG | PLACE_NAME_TAKEN). */
export function createPlace(db: Db, name: string): Place {
  const cleaned = cleanName(name);
  return db.transaction((tx) => {
    const problem = placeNameError(cleaned, namesTaken(tx, null));
    if (problem) throw new ValidationError('name', problem);
    const id = newId();
    const now = Date.now();
    tx.insert(places)
      .values({
        id,
        createdAt: now,
        updatedAt: now,
        name: cleaned,
        nameNormalized: normalizeText(cleaned),
      })
      .run();
    return { id, name: cleaned };
  });
}

/** The same errors; its own name in another case passes. Error for an unknown id. */
export function renamePlace(db: Db, id: string, name: string): Place {
  const cleaned = cleanName(name);
  return db.transaction((tx) => {
    if (!tx.select({ id: places.id }).from(places).where(eq(places.id, id)).get()) {
      throw new Error(`Place not found: ${id}`);
    }
    const problem = placeNameError(cleaned, namesTaken(tx, id));
    if (problem) throw new ValidationError('name', problem);
    tx.update(places)
      .set({ name: cleaned, nameNormalized: normalizeText(cleaned), updatedAt: Date.now() })
      .where(eq(places.id, id))
      .run();
    return { id, name: cleaned };
  });
}

/** One place with its counts, as listPlaces gives it; null for an unknown id. */
export function getPlace(db: Db, id: string): PlaceListItem | null {
  return listPlaces(db).find((place) => place.id === id) ?? null;
}

/**
 * In one transaction: its workouts become "sem local", its machine settings go, then the place.
 * The default and the other places' settings stay. The place's own routine lists go with it.
 * Error for an unknown id.
 */
export function deletePlace(db: Db, id: string): void {
  db.transaction((tx) => {
    if (!tx.select({ id: places.id }).from(places).where(eq(places.id, id)).get()) {
      throw new Error(`Place not found: ${id}`);
    }
    tx.update(workouts)
      .set({ placeId: null, updatedAt: Date.now() })
      .where(eq(workouts.placeId, id))
      .run();
    tx.delete(machineSettings).where(eq(machineSettings.placeId, id)).run();
    deletePlaceLists(tx, placeListIds(tx, { placeId: id }));
    tx.delete(places).where(eq(places.id, id)).run();
  });
}

/**
 * The place of the most recent workout (any status, by date then start): null when that workout was
 * "sem local", or when there is no workout. Only the latest workout counts.
 */
export function lastUsedPlace(db: Db): Place | null {
  const latest = db
    .select({ placeId: workouts.placeId })
    .from(workouts)
    .orderBy(desc(workouts.date), desc(workouts.startedAt))
    .limit(1)
    .get();
  if (!latest?.placeId) return null;
  const place = db
    .select({ id: places.id, name: places.name })
    .from(places)
    .where(eq(places.id, latest.placeId))
    .get();
  return place ?? null;
}

/**
 * Puts a workout of any status at a place (null: "sem local"). ValidationError('place',
 * 'Este local não está disponível.') for an unknown place; Error for an unknown workout.
 */
export function setWorkoutPlace(db: Db, workoutId: string, placeId: string | null): void {
  db.transaction((tx) => {
    if (!tx.select({ id: workouts.id }).from(workouts).where(eq(workouts.id, workoutId)).get()) {
      throw new Error(`Workout not found: ${workoutId}`);
    }
    assertPlaceExists(tx, placeId);
    tx.update(workouts)
      .set({ placeId, updatedAt: Date.now() })
      .where(eq(workouts.id, workoutId))
      .run();
  });
}

/**
 * Throws ValidationError('place', 'Este local não está disponível.') for a place id that does not exist;
 * nothing for null. The only place that sentence is written.
 */
export function assertPlaceExists(tx: Db, placeId: string | null): void {
  if (placeId === null) return;
  if (!tx.select({ id: places.id }).from(places).where(eq(places.id, placeId)).get()) {
    throw new ValidationError('place', PLACE_NOT_AVAILABLE);
  }
}

/**
 * The names of the places among `placeIds`: the distinct ids that are not null, in one query bound by
 * place (never by workout); no query at all when no id is left.
 */
export function placeNames(db: Db, placeIds: readonly (string | null)[]): Map<string, string> {
  const distinct = [...new Set(placeIds.filter((id): id is string => id !== null))];
  if (distinct.length === 0) return new Map();
  const rows = db
    .select({ id: places.id, name: places.name })
    .from(places)
    .where(inArray(places.id, distinct))
    .all();
  return new Map(rows.map((row) => [row.id, row.name]));
}
