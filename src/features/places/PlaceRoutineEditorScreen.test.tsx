import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

import { getRoutineDraftAt } from '@/db/repositories/placeRoutines';
import { createPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import type { Db } from '@/db/types';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { expectWarning } from '@/testing/toastAssertions';
import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { PlaceRoutineEditorProvider } from './PlaceRoutineEditorContext';
import PlaceRoutineEditorScreen from './PlaceRoutineEditorScreen';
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

async function setup(variation = '0') {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const placeId = createPlace(db, 'Bluefit Savassi').id;
  mockParams = { placeId, routineId, variation };
  await renderWithProviders(
    <PlaceRoutineEditorProvider
      routineId={routineId}
      placeId={placeId}
      variationIndex={Number(variation)}
    >
      <PlaceRoutineEditorScreen />
    </PlaceRoutineEditorProvider>,
    { db },
  );
  return { db, routineId, placeId };
}

const exerciseNames = () =>
  screen
    .getAllByTestId(/^exercise-row-/)
    .map((row) => within(row).getAllByText(/./)[0]?.props.children as string);

function removeByAction(name: string) {
  return fireEvent(
    screen.getByRole('button', { name: new RegExp(`^${name}`) }),
    'accessibilityAction',
    {
      nativeEvent: { actionName: 'remove' },
    },
  );
}

describe('PlaceRoutineEditorScreen', () => {
  it('shows the list of the variation at the place, with the place and the line that it changes only there', async () => {
    await setup();

    const title = within(screen.getByTestId('place-routine-editor-title'));
    expect(title.getByText('Ficha A')).toBeOnTheScreen();
    expect(title.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Local: Bluefit Savassi')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Local: Bluefit Savassi, trocar')).not.toBeOnTheScreen();
    expect(screen.getByText('Muda só neste local. A ficha padrão fica igual.')).toBeOnTheScreen();
    expect(screen.getByText('EXERCÍCIOS DA VARIAÇÃO A1')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(4);
    expect(
      within(screen.getAllByTestId(/^exercise-row-/)[0]!).getByText('1 aquec. + 2 trab.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeOnTheScreen();
  });

  it('opens an exercise of the list on its own screen at the place', async () => {
    const { placeId, routineId } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: /^Remada curvada com barra/ }));
    expect(mockPush).toHaveBeenCalledWith(`/place-routine/${placeId}/${routineId}/0/exercise/1`);
  });

  it('adds exercises from the picker and saves the list for the place', async () => {
    const { db, routineId, placeId } = await setup();
    const routine = getRoutineDraft(db, routineId);

    await fireEvent.press(screen.getAllByRole('button', { name: /Adicionar/ })[0]!);
    expect(mockPush).toHaveBeenCalledTimes(1);
    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ficha salva para Bluefit Savassi')).toBeOnTheScreen();
    const list = getRoutineDraftAt(db, routineId, placeId)?.draft.variations[0]?.exercises ?? [];
    expect(list.map((exercise) => exercise.exerciseName).at(-1)).toBe('Voador');
    expect(getRoutineDraft(db, routineId)).toEqual(routine);
  });

  it('takes an exercise off the list of the place by swiping it', async () => {
    const { db, routineId, placeId } = await setup();
    await removeByAction('Puxada alta pela frente');
    expect(exerciseNames()).not.toContain('Puxada alta pela frente');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(getRoutineDraftAt(db, routineId, placeId)?.own).toEqual([true, false]);
  });

  it('warns "Nada mudou" when nothing changed', async () => {
    await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expectWarning('Nada mudou');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('shows why a list cannot be saved', async () => {
    const { db, routineId, placeId } = await setup('1');
    await removeByAction('Agachamento livre');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('A variação A2 está sem exercícios.');
    expect(mockBack).not.toHaveBeenCalled();
    expect(getRoutineDraftAt(db, routineId, placeId)?.own).toEqual([false, false]);
  });

  it('asks before leaving with changes, also on the hardware back button', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener');
    await setup();
    await fireEvent.press(screen.getByLabelText('Voltar'));
    expect(mockBack).toHaveBeenCalledTimes(1);

    await removeByAction('Leg press 45°');
    await fireEvent.press(screen.getByLabelText('Voltar'));
    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(screen.getByText('As mudanças feitas nesta ficha serão perdidas.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar editando' }));
    expect(mockBack).toHaveBeenCalledTimes(1);

    const handlers = addListener.mock.calls.map(([, handler]) => handler);
    let handled = false;
    await act(async () => {
      handled =
        handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 }) ?? false;
    });
    expect(handled).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    expect(mockBack).toHaveBeenCalledTimes(2);
  });

  it('goes back and reports a list that cannot be found', async () => {
    const db: Db = seededDb();
    const routineId = saveTestRoutine(db);
    mockParams = { placeId: 'missing', routineId, variation: '0' };
    await renderWithProviders(
      <PlaceRoutineEditorProvider routineId={routineId} placeId="missing" variationIndex={0}>
        <PlaceRoutineEditorScreen />
      </PlaceRoutineEditorProvider>,
      { db },
    );
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('opens the whole routine name on a tap of the cut bar title (mockup 223)', async () => {
    await setup();
    await measureLines('place-routine-editor-title-measure', 2);
    await fireEvent.press(
      within(screen.getByTestId('place-routine-editor-title')).getByText('Ficha A'),
    );
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a tap of the bar title when it is whole (mockup 223)', async () => {
    await setup();
    await measureLines('place-routine-editor-title-measure', 1);
    await fireEvent.press(
      within(screen.getByTestId('place-routine-editor-title')).getByText('Ficha A'),
    );
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
