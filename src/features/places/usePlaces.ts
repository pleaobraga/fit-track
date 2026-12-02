import { useCallback, useEffect, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { createPlace, listPlaces, type Place, type PlaceListItem } from '@/db/repositories/places';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';

/**
 * The places, read when `active` turns true (and again after one is created here), and the
 * creation of one through `useAttempt(screen)`. A failed read is reported and leaves the list empty.
 */
export function usePlaces(
  screen: string,
  active: boolean,
): {
  places: PlaceListItem[];
  /** The place created, or null when it failed (a ValidationError was warned, anything else reported). */
  create(name: string): Place | null;
} {
  const db = useDb();
  const attempt = useAttempt(screen);
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo(() => {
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

  const create = useCallback(
    (name: string): Place | null => {
      const made: { place: Place | null } = { place: null };
      attempt('criar local', () => {
        made.place = createPlace(db, name);
      });
      if (made.place !== null) setVersion((current) => current + 1);
      return made.place;
    },
    [attempt, db],
  );

  return { places: read.places, create };
}
