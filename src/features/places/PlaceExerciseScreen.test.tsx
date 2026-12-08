import { fireEvent, screen } from '@testing-library/react-native';

import { getMachineSettings, saveMachineSettings } from '@/db/repositories/machineSettings';
import { getRoutineDraftAt } from '@/db/repositories/placeRoutines';
import { createPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { expectWarning } from '@/testing/toastAssertions';
import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import PlaceExerciseScreen from './PlaceExerciseScreen';
import { PlaceRoutineEditorProvider } from './PlaceRoutineEditorContext';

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

const settings = [
  { name: 'Altura do banco', value: '6' },
  { name: 'Encosto', value: '3' },
];

function seed() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const placeId = createPlace(db, 'Bluefit Savassi').id;
  const row = exerciseId(db, 'Remada curvada com barra');
  return { db, routineId, placeId, row };
}

async function show(seeded: ReturnType<typeof seed>, itemId = '1') {
  mockParams = {
    placeId: seeded.placeId,
    routineId: seeded.routineId,
    variation: '0',
    itemId,
  };
  await renderWithProviders(
    <PlaceRoutineEditorProvider
      routineId={seeded.routineId}
      placeId={seeded.placeId}
      variationIndex={0}
    >
      <PlaceExerciseScreen />
    </PlaceRoutineEditorProvider>,
    { db: seeded.db },
  );
}

async function saveSheet() {
  const buttons = screen.getAllByRole('button', { name: 'Salvar' });
  await fireEvent.press(buttons[buttons.length - 1] as never);
}

describe('PlaceExerciseScreen', () => {
  it('shows the exercise with the place, its settings at the place and its planned sets', async () => {
    const seeded = seed();
    saveMachineSettings(seeded.db, { exerciseId: seeded.row, placeId: seeded.placeId, settings });
    await show(seeded);

    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    expect(screen.getByText('Costas')).toBeOnTheScreen();
    expect(screen.getByLabelText('Local: Bluefit Savassi')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Ajustes do aparelho: Altura do banco 6, Encosto 3' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('padrão')).not.toBeOnTheScreen();
    expect(screen.queryByText('do padrão')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga do Trabalho 1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeOnTheScreen();
  });

  it('marks the settings "do padrão" while the place follows the default', async () => {
    const seeded = seed();
    saveMachineSettings(seeded.db, { exerciseId: seeded.row, placeId: null, settings });
    await show(seeded);

    expect(screen.getByText('do padrão')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Ajustes do aparelho: Altura do banco 6, Encosto 3' }),
    ).toBeOnTheScreen();
  });

  it('shows a machine left empty at the place as empty, untagged, without the default', async () => {
    const seeded = seed();
    saveMachineSettings(seeded.db, { exerciseId: seeded.row, placeId: null, settings });
    saveMachineSettings(seeded.db, {
      exerciseId: seeded.row,
      placeId: seeded.placeId,
      settings: [],
    });
    await show(seeded);

    const box = screen.getByRole('button', {
      name: 'Ajustes do aparelho: nenhum ajuste neste local',
    });
    expect(screen.queryByText('do padrão')).not.toBeOnTheScreen();
    expect(screen.queryByText('padrão')).not.toBeOnTheScreen();
    await fireEvent.press(box);
    expect(screen.getByText('Cancelar')).toBeOnTheScreen();
  });

  it('opens the settings sheet on the fields and saves them for the place only', async () => {
    const seeded = seed();
    saveMachineSettings(seeded.db, { exerciseId: seeded.row, placeId: null, settings });
    await show(seeded);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Ajustes do aparelho: Altura do banco 6, Encosto 3' }),
    );
    expect(screen.getByText('Remada curvada com barra · Bluefit Savassi')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '5');
    await saveSheet();

    expect(getMachineSettings(seeded.db, seeded.row, seeded.placeId).settings).toEqual([
      { name: 'Altura do banco', value: '6' },
      { name: 'Encosto', value: '5' },
    ]);
    expect(getMachineSettings(seeded.db, seeded.row, null).settings).toEqual(settings);
  });

  it('saves the list for the place at once with "Salvar" and goes back', async () => {
    const seeded = seed();
    const routine = getRoutineDraft(seeded.db, seeded.routineId);
    await show(seeded);
    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '70');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    const list =
      getRoutineDraftAt(seeded.db, seeded.routineId, seeded.placeId)?.draft.variations[0]
        ?.exercises ?? [];
    expect(list[1]?.sets[1]?.loadGrams).toBe(70_000);
    expect(getRoutineDraft(seeded.db, seeded.routineId)).toEqual(routine);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ficha salva para Bluefit Savassi')).toBeOnTheScreen();
  });

  it('only goes back when nothing changed', async () => {
    const seeded = seed();
    await show(seeded);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Ficha salva para Bluefit Savassi')).not.toBeOnTheScreen();
    expect(getRoutineDraftAt(seeded.db, seeded.routineId, seeded.placeId)?.own).toEqual([
      false,
      false,
    ]);
  });

  it('warns and stays when the list cannot be saved', async () => {
    const seeded = seed();
    await show(seeded);
    await fireEvent.press(screen.getByLabelText('Remover Trabalho 2'));
    await fireEvent.press(screen.getByLabelText('Remover Trabalho 1'));
    await fireEvent.press(screen.getByLabelText('Remover Aquecimento 1'));

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expectWarning('Remada curvada com barra, na variação A1, está sem séries.');
    expect(mockBack).not.toHaveBeenCalled();
    expect(getRoutineDraftAt(seeded.db, seeded.routineId, seeded.placeId)?.own).toEqual([
      false,
      false,
    ]);
  });

  it('goes back for an item that is not in the list', async () => {
    const seeded = seed();
    await show(seeded, '9');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Salvar' })).not.toBeOnTheScreen();
  });
});
