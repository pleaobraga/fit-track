import { fireEvent, screen } from '@testing-library/react-native';

import * as placesRepository from '@/db/repositories/places';
import { createPlace, listPlaces, setWorkoutPlace } from '@/db/repositories/places';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';

import PlacesScreen from './PlacesScreen';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
});
afterEach(() => jest.restoreAllMocks());

function workoutAt(db: Db, day: number, placeId: string) {
  const id = finishTestWorkout(db, {
    start: new Date(2026, 10, day, 18, 20),
    done: [{ exercise: 'Leg press 45°', sets: [{ kind: 'work', loadGrams: 80000, reps: 10 }] }],
  });
  setWorkoutPlace(db, id, placeId);
}

describe('PlacesScreen', () => {
  it('lists the places with their workouts and the last one, the latest first', async () => {
    const db = seededDb();
    const smartFit = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    createPlace(db, 'Casa');
    workoutAt(db, 24, bluefit.id);
    workoutAt(db, 28, smartFit.id);
    workoutAt(db, 30, smartFit.id);
    await renderWithProviders(<PlacesScreen />, { db });

    expect(screen.getByText('Locais')).toBeOnTheScreen();
    expect(screen.getByText('2 treinos · último em 30/11')).toBeOnTheScreen();
    expect(screen.getByText('1 treino · último em 24/11')).toBeOnTheScreen();
    expect(screen.getByText('nenhum treino')).toBeOnTheScreen();
    const order = screen
      .getAllByRole('button', { name: /^(Smart Fit Centro|Bluefit Savassi|Casa),/ })
      .map((node) => String(node.props.accessibilityLabel).split(',')[0]);
    expect(order).toEqual(['Smart Fit Centro', 'Bluefit Savassi', 'Casa']);
  });

  it('opens a place', async () => {
    const db = seededDb();
    const smartFit = createPlace(db, 'Smart Fit Centro');
    await renderWithProviders(<PlacesScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: /^Smart Fit Centro,/ }));
    expect(mockPush).toHaveBeenCalledWith(`/places/${smartFit.id}`);
  });

  it('creates a place from "Novo local" and shows it in the list', async () => {
    const db = seededDb();
    await renderWithProviders(<PlacesScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Academia do Prédio');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(listPlaces(db).map((place) => place.name)).toEqual(['Academia do Prédio']);
    expect(screen.getByRole('button', { name: /^Academia do Prédio,/ })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Nome do local')).not.toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('refuses a name already taken on the sheet', async () => {
    const db = seededDb();
    createPlace(db, 'Smart Fit Centro');
    await renderWithProviders(<PlacesScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'smart fit centro');
    expect(screen.getByText('Já existe um local com esse nome.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('says when there is no place', async () => {
    await renderWithProviders(<PlacesScreen />, { db: seededDb() });
    expect(screen.getByText('Nenhum local ainda.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Novo local' })).toBeOnTheScreen();
  });

  it('reports a read that fails', async () => {
    const db = seededDb();
    jest.spyOn(placesRepository, 'listPlaces').mockImplementation(() => {
      throw new Error('disk');
    });
    await renderWithProviders(<PlacesScreen />, { db });
    expect(listErrors(db).map((entry) => entry.action)).toContain('ler os locais');
  });

  it('opens the whole name of a place on a long press when it is cut (mockup 223)', async () => {
    const db = seededDb();
    const place = createPlace(db, 'Smart Fit Centro');
    await renderWithProviders(<PlacesScreen />, { db });
    await measureLines(`places-name-${place.id}-measure`, 2);
    await fireEvent(screen.getByRole('button', { name: /^Smart Fit Centro/ }), 'longPress');
    expect(screen.getByText('LOCAL')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name of a place is whole (mockup 223)', async () => {
    const db = seededDb();
    const place = createPlace(db, 'Smart Fit Centro');
    await renderWithProviders(<PlacesScreen />, { db });
    await measureLines(`places-name-${place.id}-measure`, 1);
    await fireEvent(screen.getByRole('button', { name: /^Smart Fit Centro/ }), 'longPress');
    expect(screen.queryByText('LOCAL')).not.toBeOnTheScreen();
  });
});
