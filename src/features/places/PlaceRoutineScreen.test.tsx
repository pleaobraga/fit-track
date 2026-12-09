import { fireEvent, screen, within } from '@testing-library/react-native';

import { saveMachineSettings } from '@/db/repositories/machineSettings';
import * as placeRoutinesRepository from '@/db/repositories/placeRoutines';
import { hasPlaceVariation, savePlaceVariation } from '@/db/repositories/placeRoutines';
import { createPlace } from '@/db/repositories/places';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import PlaceRoutineScreen from './PlaceRoutineScreen';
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
afterEach(() => jest.restoreAllMocks());

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const smartFit = createPlace(db, 'Smart Fit Centro');
  const bluefit = createPlace(db, 'Bluefit Savassi');
  mockParams = { id: smartFit.id, routineId };
  return { db, routineId, smartFit, bluefit };
}

function ownA1(db: Db, routineId: string, placeId: string) {
  savePlaceVariation(db, {
    routineId,
    placeId,
    variationIndex: 0,
    exercises: ['Agachamento livre', 'Remada curvada com barra', 'Puxada alta pela frente'].map(
      (name) => exerciseDraft(db, name),
    ),
  });
}

function rows(): string[] {
  return within(screen.getByTestId('place-routine-list'))
    .getAllByRole('button')
    .map((node) => String(node.props.accessibilityLabel).split(',')[0] ?? '');
}

describe('PlaceRoutineScreen', () => {
  it('shows the routine at the place as a clean list: names and groups only', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    expect(screen.getByText('Ficha no local')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Local: Smart Fit Centro, trocar' }),
    ).toBeOnTheScreen();
    expect(rows()).toEqual([
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
    expect(screen.getByRole('button', { name: 'Leg press 45°, Quadríceps' })).toBeOnTheScreen();
    expect(screen.queryByText(/aquec\./)).not.toBeOnTheScreen();
    expect(screen.getByText('EXERCÍCIOS DA VARIAÇÃO A1')).toBeOnTheScreen();
  });

  it('opens the machine settings of an exercise at this place, to read, with "Editar"', async () => {
    const { db, smartFit } = setup();
    saveMachineSettings(db, {
      exerciseId: exerciseId(db, 'Remada curvada com barra'),
      placeId: smartFit.id,
      settings: [{ name: 'Altura do banco', value: '4' }],
    });
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: /^Remada curvada com barra,/ }));
    expect(screen.getByText('Remada curvada com barra · Smart Fit Centro')).toBeOnTheScreen();
    expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
    expect(screen.getByText('Fechar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeOnTheScreen();
  });

  it('opens a machine left empty at this place empty, without the default', async () => {
    const { db, smartFit } = setup();
    const row = exerciseId(db, 'Remada curvada com barra');
    saveMachineSettings(db, {
      exerciseId: row,
      placeId: null,
      settings: [{ name: 'Banco', value: '4' }],
    });
    saveMachineSettings(db, { exerciseId: row, placeId: smartFit.id, settings: [] });
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: /^Remada curvada com barra,/ }));
    expect(screen.getByText('Nenhum ajuste anotado neste local.')).toBeOnTheScreen();
    expect(screen.queryByText('Do padrão.')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeOnTheScreen();
  });

  it('changes the place from the selector without leaving the routine', async () => {
    const { db, routineId, bluefit } = setup();
    ownA1(db, routineId, bluefit.id);
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Local: Smart Fit Centro, trocar' }));
    expect(screen.queryByRole('radio', { name: 'Sem local' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));
    expect(
      screen.getByRole('button', { name: 'Local: Bluefit Savassi, trocar' }),
    ).toBeOnTheScreen();
    expect(rows()).toEqual([
      'Agachamento livre',
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('creates a place from the selector and shows the routine there', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Local: Smart Fit Centro, trocar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Academia Nova');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByRole('button', { name: 'Local: Academia Nova, trocar' })).toBeOnTheScreen();
    expect(rows()).toHaveLength(4);
  });

  it('shows the variations of a routine with more than one, and their lists', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    expect(screen.getByRole('button', { name: 'A1' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));
    expect(rows()).toEqual(['Agachamento livre']);
    expect(screen.getByText('EXERCÍCIOS DA VARIAÇÃO A2')).toBeOnTheScreen();
  });

  it("says how the place's list differs from the routine, and nothing for a place that follows it", async () => {
    const { db, routineId, smartFit } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    expect(screen.queryByText('Diferente do padrão')).not.toBeOnTheScreen();
    ownA1(db, routineId, smartFit.id);
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    expect(screen.getByText('Diferente do padrão neste local:')).toBeOnTheScreen();
    expect(screen.getByText(/1 exercício trocado, 1 tirado\./)).toBeOnTheScreen();
  });

  it('goes back to the routine after a confirmation', async () => {
    const { db, routineId, smartFit } = setup();
    ownA1(db, routineId, smartFit.id);
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao padrão' }));
    expect(screen.getByText('Voltar ao padrão?')).toBeOnTheScreen();
    expect(
      screen.getByText('As mudanças feitas nesta ficha só para Smart Fit Centro serão perdidas.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(hasPlaceVariation(db, { routineId, variationIndex: 0, placeId: smartFit.id })).toBe(
      true,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao padrão' }));
    const dialog = screen.getAllByRole('button', { name: 'Voltar ao padrão' });
    await fireEvent.press(dialog[dialog.length - 1] ?? dialog[0]!);
    expect(hasPlaceVariation(db, { routineId, variationIndex: 0, placeId: smartFit.id })).toBe(
      false,
    );
    expect(screen.queryByText('Diferente do padrão neste local:')).not.toBeOnTheScreen();
    expect(screen.getByText('Ficha de volta ao padrão')).toBeOnTheScreen();
  });

  it('opens the change of the routine at this place', async () => {
    const { db, routineId, smartFit } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Mudar a ficha neste local' }));
    expect(mockPush).toHaveBeenCalledWith(`/place-routine/${smartFit.id}/${routineId}/0`);
  });

  it('reports a routine that cannot be read', async () => {
    const { db } = setup();
    jest.spyOn(placeRoutinesRepository, 'getRoutineDraftAt').mockImplementation(() => {
      throw new Error('disk');
    });
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    expect(listErrors(db).map((entry) => entry.action)).toContain('ler a ficha no local');
  });

  it('shows each exercise in up to two lines with its group tag (mockup 217)', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    expect(
      within(screen.getByTestId('place-exercise-title-0')).getByText('Quadríceps'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('place-exercise-title-0-name')).toHaveProp('numberOfLines', 2);
  });

  it('opens the whole name on a long press when it is cut (mockup 223)', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await measureLines(`place-exercise-title-0-measure`, 3);
    await fireEvent(screen.getByTestId('place-exercise-0'), 'longPress');
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name is not cut (mockup 223)', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await measureLines(`place-exercise-title-0-measure`, 1);
    await fireEvent(screen.getByTestId('place-exercise-0'), 'longPress');
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });

  it('opens the whole routine name on a tap of the cut title (mockup 223)', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await measureLines('place-routine-name-measure', 3);
    await fireEvent.press(screen.getByTestId('place-routine-name'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a tap of the whole routine name (mockup 223)', async () => {
    const { db } = setup();
    await renderWithProviders(<PlaceRoutineScreen />, { db });
    await measureLines('place-routine-name-measure', 1);
    await fireEvent.press(screen.getByTestId('place-routine-name'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
