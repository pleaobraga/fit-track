import { NO_PLACE_KEY } from '@/domain/places';

import type { ExerciseSession } from './evolution';
import { ALL_PLACES_KEY, newestPlaceKey, placeChoices, sessionsAt } from './placeFilter';
import { bench } from './testing/benchSessions';

const SMART = { placeId: 'p-smart', placeName: 'Smart Fit Centro' };
const BLUE = { placeId: 'p-blue', placeName: 'Bluefit Savassi' };
const NONE = { placeId: null, placeName: null };

function at(index: number): ExerciseSession {
  const session = bench[index];
  if (!session) throw new Error(`No bench session ${index}`);
  return session;
}

/** The bench sessions from the index on, each with the place given in the same order. */
function placed(...places: (typeof SMART | typeof NONE)[]): ExerciseSession[] {
  return places.map((place, index) => ({ ...at(index), ...place }));
}

describe('placeChoices', () => {
  it('offers the places by their newest session, "Sem local" among them, and "Todos" last', () => {
    // Smart on the oldest and on the newest, then Blue, then none: by their newest, Smart, Blue, none.
    const sessions = [
      { ...at(0), ...SMART },
      { ...at(1), ...NONE },
      { ...at(2), ...BLUE },
      { ...at(7), ...SMART },
    ];
    expect(placeChoices(sessions)).toEqual([
      { key: 'p-smart', label: 'Smart Fit Centro' },
      { key: 'p-blue', label: 'Bluefit Savassi' },
      { key: NO_PLACE_KEY, label: 'Sem local' },
      { key: ALL_PLACES_KEY, label: 'Todos' },
    ]);
  });

  it('orders by the newest session of each place, not by how many it has', () => {
    const sessions = [
      { ...at(0), ...SMART },
      { ...at(1), ...SMART },
      { ...at(2), ...NONE },
    ];
    expect(placeChoices(sessions).map((choice) => choice.key)).toEqual([
      NO_PLACE_KEY,
      'p-smart',
      ALL_PLACES_KEY,
    ]);
  });

  it('offers nothing when every session was at one place, or every one without place', () => {
    expect(placeChoices(placed(SMART, SMART, SMART))).toEqual([]);
    expect(placeChoices(placed(NONE, NONE))).toEqual([]);
    expect(placeChoices([])).toEqual([]);
  });
});

describe('newestPlaceKey', () => {
  it('opens on the place of the newest session, "Sem local" included', () => {
    expect(newestPlaceKey(placed(BLUE, SMART))).toBe('p-smart');
    expect(newestPlaceKey(placed(SMART, NONE))).toBe(NO_PLACE_KEY);
    // The input order does not matter: the date and the start do.
    expect(newestPlaceKey([...placed(BLUE, SMART)].reverse())).toBe('p-smart');
  });

  it('is "Todos" without sessions', () => {
    expect(newestPlaceKey([])).toBe(ALL_PLACES_KEY);
  });
});

describe('sessionsAt', () => {
  const sessions = placed(SMART, NONE, BLUE, SMART);

  it('keeps every session for "Todos"', () => {
    expect(sessionsAt(sessions, ALL_PLACES_KEY)).toHaveLength(sessions.length);
  });

  it('keeps only the sessions of the place, or of none for NO_PLACE_KEY', () => {
    expect(sessionsAt(sessions, 'p-smart').map((session) => session.workoutId)).toEqual([
      at(0).workoutId,
      at(3).workoutId,
    ]);
    expect(sessionsAt(sessions, NO_PLACE_KEY).map((session) => session.workoutId)).toEqual([
      at(1).workoutId,
    ]);
    expect(sessionsAt(sessions, 'p-other')).toEqual([]);
  });
});
