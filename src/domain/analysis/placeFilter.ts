import { NO_PLACE_LABEL, placeKey } from '@/domain/places';

import type { PlacedSession } from './slices';

/** The key of "Todos" in the row of places. Not an id (those are UUIDs) and not NO_PLACE_KEY. */
export const ALL_PLACES_KEY = 'all';

export type PlaceChoice = { key: string; label: string };

/** Newest first: the later date, then the later start. */
function newerFirst(a: PlacedSession, b: PlacedSession): number {
  return b.date.localeCompare(a.date) || b.startedAt - a.startedAt;
}

/**
 * The places the sessions were done in, by their newest session, newest first ("Sem local" among
 * them, NO_PLACE_KEY), then "Todos" (ALL_PLACES_KEY). Empty when they were done in fewer than two
 * places.
 */
export function placeChoices(sessions: readonly PlacedSession[]): PlaceChoice[] {
  const choices: PlaceChoice[] = [];
  const seen = new Set<string>();
  // The first session met of a place, going newest first, is its newest.
  for (const session of [...sessions].sort(newerFirst)) {
    const key = placeKey(session.placeId);
    if (seen.has(key)) continue;
    seen.add(key);
    choices.push({ key, label: session.placeName ?? NO_PLACE_LABEL });
  }
  if (choices.length < 2) return [];
  return [...choices, { key: ALL_PLACES_KEY, label: 'Todos' }];
}

/** The key of the place of the newest session (by date, then start); ALL_PLACES_KEY without sessions. */
export function newestPlaceKey(sessions: readonly PlacedSession[]): string {
  const newest = [...sessions].sort(newerFirst)[0];
  return newest === undefined ? ALL_PLACES_KEY : placeKey(newest.placeId);
}

/** The sessions of that place; every one for ALL_PLACES_KEY. */
export function sessionsAt<T extends PlacedSession>(sessions: readonly T[], key: string): T[] {
  if (key === ALL_PLACES_KEY) return [...sessions];
  return sessions.filter((session) => placeKey(session.placeId) === key);
}
