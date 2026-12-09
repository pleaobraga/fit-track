import { fireEvent, screen } from '@testing-library/react-native';

import { createPlace, getPlace, setWorkoutPlace } from '@/db/repositories/places';
import { archiveRoutine } from '@/db/repositories/routines';
import { getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import PlaceScreen from './PlaceScreen';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
});

function workoutAt(db: Db, routineId: string, day: number, placeId: string): string {
  const id = finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 10, day, 18, 20),
    done: [{ exercise: 'Leg press 45°', sets: [{ kind: 'work', loadGrams: 80000, reps: 10 }] }],
  });
  setWorkoutPlace(db, id, placeId);
  return id;
}

function setup() {
  const db = seededDb();
  const fichaA = saveTestRoutine(db);
  const fichaB = saveTestRoutine(db, { name: 'Ficha B' });
  const fichaC = saveTestRoutine(db, { name: 'Ficha C' });
  const place = createPlace(db, 'Smart Fit Centro');
  const workouts = [
    workoutAt(db, fichaA, 20, place.id),
    workoutAt(db, fichaA, 25, place.id),
    workoutAt(db, fichaB, 30, place.id),
  ];
  mockParams = { id: place.id };
  return { db, place, fichaA, fichaB, fichaC, workouts };
}

function rowNames(): string[] {
  return screen
    .getAllByRole('button', { name: /^Ficha [ABC]/ })
    .map((node) => String(node.props.accessibilityLabel).split(',')[0] ?? '');
}

describe('PlaceScreen', () => {
  it('shows the name, the workouts and every active routine in the order of the routines tab', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceScreen />, { db });

    expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
    expect(screen.getByText('3 treinos · último em 30/11')).toBeOnTheScreen();
    expect(screen.getByText('FICHAS')).toBeOnTheScreen();
    expect(rowNames()).toEqual(['Ficha A', 'Ficha B', 'Ficha C']);
    expect(screen.getByText('2 treinos · último em 25/11')).toBeOnTheScreen();
    expect(screen.getByText('1 treino · último em 30/11')).toBeOnTheScreen();
    expect(screen.queryByText('nenhum treino')).not.toBeOnTheScreen();
    expect(screen.queryByText('Fichas feitas aqui')).not.toBeOnTheScreen();
  });

  it('opens a routine at this place, done there or not', async () => {
    const { db, place, fichaA, fichaC } = setup();
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: /^Ficha A/ }));
    expect(mockPush).toHaveBeenLastCalledWith(`/places/${place.id}/routine/${fichaA}`);
    await fireEvent.press(screen.getByRole('button', { name: /^Ficha C/ }));
    expect(mockPush).toHaveBeenLastCalledWith(`/places/${place.id}/routine/${fichaC}`);
  });

  it('lists the routines at a place never trained, none with a date', async () => {
    const { db } = setup();
    mockParams = { id: createPlace(db, 'Casa').id };
    await renderWithProviders(<PlaceScreen />, { db });
    expect(rowNames()).toEqual(['Ficha A', 'Ficha B', 'Ficha C']);
    expect(screen.queryByText(/último em/)).not.toBeOnTheScreen();
    expect(screen.getByText('nenhum treino')).toBeOnTheScreen();
  });

  it('says when there is no routine at all', async () => {
    const db = seededDb();
    const fichaA = saveTestRoutine(db);
    archiveRoutine(db, fichaA);
    mockParams = { id: createPlace(db, 'Casa').id };
    await renderWithProviders(<PlaceScreen />, { db });
    expect(screen.getByText('Você ainda não tem fichas.')).toBeOnTheScreen();
  });

  it('renames the place from the pencil', async () => {
    const { db, place } = setup();
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Editar local' }));
    expect(screen.getByLabelText('Nome do local').props.value).toBe('Smart Fit Centro');
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Smart Fit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(getPlace(db, place.id)?.name).toBe('Smart Fit Savassi');
    expect(screen.getByText('Local salvo')).toBeOnTheScreen();
    expect(screen.getByText('Smart Fit Savassi')).toBeOnTheScreen();
  });

  it('refuses the name of another place on the sheet', async () => {
    const { db } = setup();
    createPlace(db, 'Bluefit Savassi');
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Editar local' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'bluefit savassi');
    expect(screen.getByText('Já existe um local com esse nome.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('asks before deleting, saying what happens to the workouts', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Editar local' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar local' }));
    expect(screen.getByText('Apagar Smart Fit Centro?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Os 3 treinos feitos aqui ficam sem local. Os ajustes dos aparelhos e as fichas deste local são apagados.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Nome do local')).not.toBeOnTheScreen();
  });

  it('says one workout in the question', async () => {
    const db = seededDb();
    const fichaA = saveTestRoutine(db);
    const place = createPlace(db, 'Casa');
    workoutAt(db, fichaA, 20, place.id);
    mockParams = { id: place.id };
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Editar local' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar local' }));
    expect(
      screen.getByText(
        'O treino feito aqui fica sem local. Os ajustes dos aparelhos e as fichas deste local são apagados.',
      ),
    ).toBeOnTheScreen();
  });

  it('says no workout in the question of a place never trained', async () => {
    const db = seededDb();
    mockParams = { id: createPlace(db, 'Prédio').id };
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Editar local' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar local' }));
    expect(
      screen.getByText('Os ajustes dos aparelhos e as fichas deste local são apagados.'),
    ).toBeOnTheScreen();
  });

  it('keeps everything when the deletion is cancelled', async () => {
    const { db, place } = setup();
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Editar local' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar local' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(getPlace(db, place.id)).not.toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('deletes the place leaving its workouts without place, and goes back', async () => {
    const { db, place, workouts } = setup();
    await renderWithProviders(<PlaceScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Editar local' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar local' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar' }));
    expect(getPlace(db, place.id)).toBeNull();
    for (const id of workouts) expect(getWorkout(db, id)?.placeId).toBeNull();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Local apagado')).toBeOnTheScreen();
  });

  it('goes back and reports a place that does not exist', async () => {
    const db = seededDb();
    mockParams = { id: 'missing' };
    await renderWithProviders(<PlaceScreen />, { db });
    expect(mockBack).toHaveBeenCalled();
    expect(listErrors(db).map((entry) => entry.action)).toContain('abrir local');
  });

  it('gives each routine name up to two lines (mockup 219)', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceScreen />, { db });
    expect(screen.getByText('Ficha A')).toHaveProp('numberOfLines', 2);
  });

  describe('the whole name of a cut name (mockup 223)', () => {
    it('opens the place name on a tap when it is cut', async () => {
      const { db } = setup();
      await renderWithProviders(<PlaceScreen />, { db });
      await measureLines('place-name-measure', 3);
      await fireEvent.press(screen.getByText('Smart Fit Centro'));
      expect(screen.getByText('LOCAL')).toBeOnTheScreen();
    });

    it('opens a routine name on a long press of its row when it is cut', async () => {
      const { db, fichaB } = setup();
      await renderWithProviders(<PlaceScreen />, { db });
      await measureLines(`place-routine-name-${fichaB}-measure`, 3);
      await fireEvent(screen.getByRole('button', { name: /^Ficha B/ }), 'longPress');
      expect(screen.getByText('FICHA')).toBeOnTheScreen();
    });

    it('does nothing when the names are not cut', async () => {
      const { db, fichaB } = setup();
      await renderWithProviders(<PlaceScreen />, { db });
      await measureLines('place-name-measure', 1);
      await measureLines(`place-routine-name-${fichaB}-measure`, 1);
      await fireEvent.press(screen.getByText('Smart Fit Centro'));
      await fireEvent(screen.getByRole('button', { name: /^Ficha B/ }), 'longPress');
      expect(screen.queryByText('LOCAL')).not.toBeOnTheScreen();
      expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
    });
  });
});
