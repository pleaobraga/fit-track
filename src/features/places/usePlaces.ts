import { useEffect, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { createPlace, listPlaces, type Place, type PlaceListItem } from '@/db/repositories/places';
import { ValidationError } from '@/db/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';

/** The creation of a place: the place made, or why not (see `create`). */
export type CreatePlaceResult = { place: Place } | { failed: 'rule' | 'other' };

/**
 * The places, read when `active` turns true (and again after one is created here), and the
 * creation of one through `useAttempt(screen)`. A failed read is reported and leaves the list empty.
 * The list is also read again after a failed creation, so a name taken meanwhile shows in it.
 */
export function usePlaces(
  screen: string,
  active: boolean,
): {
  places: PlaceListItem[];
  /**
   * The place created, or why not: `rule` is a ValidationError (the name was taken meanwhile; it was
   * warned), `other` is anything else (reported). Either way the list was read again.
   */
  create(name: string): CreatePlaceResult;
} {
  const db = useDb();
  const attempt = useAttempt(screen);
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo(() => {
    // Named only so the memo runs again when `version` changes; the read itself needs no value.
    void version;
    if (!active) return { places: [] as PlaceListItem[], error: null };
    try {
      return { places: listPlaces(db), error: null };
    } catch (error) {
      return { places: [] as PlaceListItem[], error };
    }
  }, [db, active, version]);

  useEffect(() => {
    if (read.error !== null) {
      reportError(read.error, { screen, action: 'carregar locais' });
    }
  }, [read, screen]);

  const create = (name: string): CreatePlaceResult => {
    const made: { place: Place | null; rule: boolean } = { place: null, rule: false };
    attempt('criar local', () => {
      try {
        made.place = createPlace(db, name);
      } catch (error) {
        made.rule = error instanceof ValidationError;
        throw error;
      }
    });
    // Also after a failure: the name may have been taken meanwhile, and the sheet says so from the list.
    setVersion((current) => current + 1);
    return made.place === null ? { failed: made.rule ? 'rule' : 'other' } : { place: made.place };
  };

  return { places: read.places, create };
}
