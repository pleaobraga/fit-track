import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { BackHandler, FlatList, Keyboard } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import * as routinesRepo from '@/db/repositories/routines';
import {
  getRoutineDraft,
  getRoutineVersion,
  listRoutines,
  listRoutineVersions,
} from '@/db/repositories/routines';
import { registerAbsence } from '@/db/repositories/planning';
import { ValidationError } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import { listErrors } from '@/errors/errorLog';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { reorder } from '@/testing/reorder';
import {
  A1_EXERCISES,
  exerciseDraft,
  exerciseId,
  saveTestRoutine,
  seededDb,
} from '@/testing/routineFixtures';
import { expectWarning } from '@/testing/toastAssertions';
import { startTestWorkout } from '@/testing/workoutFixtures';
import { colors } from '@/theme/tokens';

import { RoutineEditorProvider } from './RoutineEditorContext';
import RoutineEditorScreen from './RoutineEditorScreen';
import * as routinesHook from './useRoutines';

const mockBack = jest.fn();
const mockPush = jest.fn();
let mockParams: { id?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ back: mockBack, push: mockPush }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockBack.mockReset();
  mockPush.mockReset();
  mockParams = {};
  jest.mocked(DateTimePickerAndroid.open).mockReset();
});

const hidden = { includeHiddenElements: true };

afterEach(() => jest.restoreAllMocks());

async function renderEditor(db: ReturnType<typeof seededDb>, id: string) {
  mockParams = { id };
  return renderWithProviders(
    <GestureHandlerRootView>
      <RoutineEditorProvider id={id}>
        <RoutineEditorScreen />
      </RoutineEditorProvider>
    </GestureHandlerRootView>,
    { db },
  );
}

function ficha(db: ReturnType<typeof seededDb>, name: string) {
  return saveTestRoutine(db, {
    name,
    variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
  });
}

function exerciseNames(): string[] {
  return screen
    .getAllByTestId(/^exercise-row-/)
    .map((row) => within(row).getAllByText(/./)[0]?.props.children as string);
}

describe('RoutineEditorScreen: fields', () => {
  it('shows the rest stepper text', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));

    expect(screen.getByText('3 dias de descanso')).toBeOnTheScreen();
    expect(screen.getByText('volta sempre no 4º dia')).toBeOnTheScreen();
  });

  it('words one day and no days of rest', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db, { recurrence: { type: 'rest_days', restDays: 1 } }));

    expect(screen.getByText('1 dia de descanso')).toBeOnTheScreen();
    expect(screen.getByText('volta sempre no 2º dia')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Diminuir'));

    expect(screen.getByText('0 dias de descanso')).toBeOnTheScreen();
    expect(screen.getByText('todo dia')).toBeOnTheScreen();
  });

  it('switches to weekdays and toggles days', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);

    await fireEvent.press(screen.getByRole('radio', { name: 'Dias da semana' }));
    expect(screen.queryByText('3 dias de descanso')).not.toBeOnTheScreen();
    for (const day of ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']) {
      expect(screen.getByRole('togglebutton', { name: day })).toBeOnTheScreen();
    }

    await fireEvent.press(screen.getByRole('togglebutton', { name: 'qua' }));
    await fireEvent.press(screen.getByRole('togglebutton', { name: 'seg' }));
    await fireEvent.press(screen.getByRole('togglebutton', { name: 'ter' }));
    await fireEvent.press(screen.getByRole('togglebutton', { name: 'ter' }));
    expect(screen.getByRole('togglebutton', { name: 'seg' })).toBeSelected();
    expect(screen.getByRole('togglebutton', { name: 'ter' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(getRoutineDraft(db, id)?.draft.recurrence).toEqual({
      type: 'weekdays',
      weekdays: [1, 3],
    });
  });

  it('switches back to rest days with three days of rest', async () => {
    const db = seededDb();
    await renderEditor(
      db,
      saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [4] } }),
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Descanso em dias' }));

    expect(screen.getByText('3 dias de descanso')).toBeOnTheScreen();
  });

  it('keeps the marked weekdays when switching to rest days and back', async () => {
    const db = seededDb();
    await renderEditor(
      db,
      saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [4] } }),
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Descanso em dias' }));
    expect(screen.getByText('3 dias de descanso')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Dias da semana' }));

    expect(screen.getByRole('togglebutton', { name: 'qui' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expectWarning('Nada mudou');
  });

  it('puts − , + and the number of rest days in a recessed well (mockup 153)', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db, { recurrence: { type: 'rest_days', restDays: 3 } }));

    const well = screen.getByTestId('rest-days-well');
    expect(well).toHaveStyle({ backgroundColor: colors.surface0, borderColor: colors.line1 });
    expect(within(well).getByText('3 dias de descanso')).toBeOnTheScreen();
  });

  it('gives "Nome" and "Descanso entre séries" a full line each (mockup 153)', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));

    const card = screen.getByTestId('routine-name-rest');
    expect(card).not.toHaveStyle({ flexDirection: 'row' });
    expect(within(card).getByLabelText('Nome')).toBeOnTheScreen();
    expect(within(card).getByLabelText('Descanso entre séries')).toBeOnTheScreen();
  });

  it('keeps the number of rest days when switching to weekdays and back', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db, { recurrence: { type: 'rest_days', restDays: 1 } }));

    await fireEvent.press(screen.getByRole('radio', { name: 'Dias da semana' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Descanso em dias' }));

    expect(screen.getByText('1 dia de descanso')).toBeOnTheScreen();
  });

  it('shows the clock and "__:__" in the muted colour for a routine without rest', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, { restSeconds: null });
    await renderEditor(db, id);

    const field = within(screen.getByLabelText('Descanso entre séries'));
    expect(field.getByText('__:__')).toHaveStyle({ color: colors.textMuted });
    expect(field.getByTestId('leading-icon-clock', hidden)).toBeOnTheScreen();
    expect(screen.queryByText(/não definido/)).not.toBeOnTheScreen();
  });

  it('shows the rest of the routine as 01:00, after the clock', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);

    const field = within(screen.getByLabelText('Descanso entre séries'));
    expect(field.getByText('01:00')).toBeOnTheScreen();
    expect(field.getByTestId('leading-icon-clock', hidden)).toBeOnTheScreen();
  });

  it('lists 01:00 to 03:00, with no empty option, and saves the chosen time', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);

    const before = screen.getAllByRole('radio').length;
    await fireEvent.press(screen.getByLabelText('Descanso entre séries'));
    const radios = screen.getAllByRole('radio', { name: /^\d\d:\d\d$/ });
    expect(screen.getAllByRole('radio')).toHaveLength(before + 5);
    expect(radios.map((option) => within(option).getByText(/./).props.children)).toEqual([
      '01:00',
      '01:30',
      '02:00',
      '02:30',
      '03:00',
    ]);
    expect(screen.getByRole('radio', { name: '01:00' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: '02:30' }));
    expect(
      within(screen.getByLabelText('Descanso entre séries')).getByText('02:30'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(getRoutineDraft(db, id)?.draft.restSeconds).toBe(150);
  });

  it('outlines the field and colours the clock in the accent while the list is open', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);
    const field = () => screen.getByLabelText('Descanso entre séries');
    const clock = () => within(field()).getByTestId('leading-icon-clock', hidden);

    expect(field()).toHaveStyle({ borderColor: colors.line1 });
    expect(clock().props.stroke).toBe(colors.textMuted);

    await fireEvent.press(field());
    expect(field()).toHaveStyle({ borderColor: colors.accent });
    expect(clock().props.stroke).toBe(colors.accent);

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(field()).toHaveStyle({ borderColor: colors.line1 });
  });

  it('takes the cursor and the outline away from the name when the rest list opens', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    const name = () => screen.getByLabelText('Nome');
    const rest = () => screen.getByLabelText('Descanso entre séries');
    // On the phone, dismissing the keyboard blurs the focused input; the test double does the same.
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {
      fireEvent(name(), 'blur');
    });

    await fireEvent(name(), 'focus');
    expect(name()).toHaveStyle({ borderColor: colors.accent });

    await fireEvent.press(rest());

    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('radio', { name: /^\d\d:\d\d$/ })).toHaveLength(5);
    expect(rest()).toHaveStyle({ borderColor: colors.accent });
    expect(name()).toHaveStyle({ borderColor: colors.line1 });
    dismiss.mockRestore();
  });

  it('keeps a rest of 30 s saved by 0.4.0 as 00:30, with no option checked', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, { restSeconds: 30 });
    await renderEditor(db, id);

    expect(
      within(screen.getByLabelText('Descanso entre séries')).getByText('00:30'),
    ).toBeOnTheScreen();
    const before = screen.getAllByRole('radio').length;
    await fireEvent.press(screen.getByLabelText('Descanso entre séries'));
    const radios = screen.getAllByRole('radio', { name: /^\d\d:\d\d$/ });
    expect(screen.getAllByRole('radio')).toHaveLength(before + 5);
    expect(radios).toHaveLength(5);
    radios.forEach((radio) => expect(radio).not.toBeChecked());

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expectWarning('Nada mudou');
    expect(getRoutineDraft(db, id)?.draft.restSeconds).toBe(30);

    await fireEvent.press(screen.getByLabelText('Descanso entre séries'));
    await fireEvent.press(screen.getByRole('radio', { name: '01:00' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(getRoutineDraft(db, id)?.draft.restSeconds).toBe(60);
  });

  it('shows a rest of 45 s as 00:45', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, { restSeconds: 45 });
    await renderEditor(db, id);

    expect(
      within(screen.getByLabelText('Descanso entre séries')).getByText('00:45'),
    ).toBeOnTheScreen();
  });

  it('shows the start date only while the routine was never used, and picks it from the dialog', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);

    expect(within(screen.getByLabelText('Começa em')).getByText('30/11/2026')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Começa em'));
    const options = jest.mocked(DateTimePickerAndroid.open).mock.calls[0]?.[0];
    expect(options?.value).toEqual(new Date(2026, 10, 30));
    await act(async () => {
      options?.onChange?.({ type: 'set', nativeEvent: {} } as never, new Date(2026, 11, 5));
    });
    expect(within(screen.getByLabelText('Começa em')).getByText('05/12/2026')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(getRoutineDraft(db, id)?.draft.startDate).toBe('2026-12-05');
  });

  it('keeps the start date when the dialog is dismissed', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));

    await fireEvent.press(screen.getByLabelText('Começa em'));
    const options = jest.mocked(DateTimePickerAndroid.open).mock.calls[0]?.[0];
    await act(async () => {
      options?.onChange?.({ type: 'dismissed', nativeEvent: {} } as never);
    });

    expect(within(screen.getByLabelText('Começa em')).getByText('30/11/2026')).toBeOnTheScreen();
  });

  it('hides the start date for a routine that was already used', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    const real = routinesRepo.getRoutineDraft;
    jest.spyOn(routinesRepo, 'getRoutineDraft').mockImplementation((...args) => {
      const found = real(...args);
      return found && { ...found, used: true };
    });
    await renderEditor(db, id);

    expect(screen.queryByLabelText('Começa em')).not.toBeOnTheScreen();
  });

  it('starts a new routine empty, today as the start date and the title "Nova ficha"', async () => {
    const db = seededDb();
    await renderEditor(db, 'new');

    expect(screen.getByText('Nova ficha')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('');
    const [year, month, day] = todayIsoDate().split('-');
    expect(
      within(screen.getByLabelText('Começa em')).getByText(`${day}/${month}/${year}`),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Mais opções')).not.toBeOnTheScreen();
  });

  it('titles an existing routine "Editar ficha"', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));

    expect(screen.getByText('Editar ficha')).toBeOnTheScreen();
  });
});

const openExercisesTab = () => fireEvent.press(screen.getByRole('radio', { name: /^Exercícios/ }));
const openDetailsTab = () => fireEvent.press(screen.getByRole('radio', { name: 'Detalhes' }));

describe('RoutineEditorScreen: variations and exercises', () => {
  it('shows each exercise with its group tag and set summary', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    const row = within(screen.getAllByTestId(/^exercise-row-/)[0]!);
    expect(row.getByText('Leg press 45°')).toBeOnTheScreen();
    expect(row.getByText('Quadríceps')).toBeOnTheScreen();
    expect(row.getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(4);
  });

  it('labels the variations and switches the list with them', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    expect(screen.getByRole('button', { name: 'A1' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));

    expect(screen.getByRole('button', { name: 'A2' })).toBeSelected();
    expect(exerciseNames()).toEqual(['Agachamento livre']);
  });

  it('duplicates the variation with the plus button', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    await fireEvent.press(screen.getByLabelText('Duplicar variação'));

    // The copy goes right after the one it was made from, and is selected.
    expect(screen.getByRole('button', { name: 'A2' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'A3' })).not.toBeSelected();
    expect(exerciseNames()).toEqual(A1_EXERCISES);
  });

  it('removes a variation after a long press and a confirmation', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    await fireEvent(screen.getByRole('button', { name: 'A2' }), 'longPress');
    expect(screen.getByText('Remover a variação A2?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'A2' })).toBeOnTheScreen();

    await fireEvent(screen.getByRole('button', { name: 'A2' }), 'longPress');
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }));

    expect(screen.queryByRole('button', { name: 'A2' })).not.toBeOnTheScreen();
    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(4);
  });

  it('does not offer removing the only variation', async () => {
    const db = seededDb();
    await renderEditor(db, ficha(db, 'Ficha C'));
    await fireEvent.press(screen.getByRole('switch', { name: 'Variação de ficha' }));
    await openExercisesTab();

    await fireEvent(screen.getByRole('button', { name: 'C' }), 'longPress');

    expect(screen.queryByText(/Remover a variação/)).not.toBeOnTheScreen();
  });

  it('opens the planned sets of the tapped exercise', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);
    await openExercisesTab();

    await fireEvent.press(screen.getByText('Puxada alta pela frente'));

    expect(mockPush).toHaveBeenCalledWith(`/routines/${id}/exercise/2`);
  });

  it('opens the planned sets of a new routine under the "new" segment', async () => {
    const db = seededDb();
    await renderEditor(db, 'new');
    await openExercisesTab();
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));
    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));

    await fireEvent.press(screen.getByText('Voador'));

    expect(mockPush).toHaveBeenLastCalledWith('/routines/new/exercise/0');
  });

  it('opens the picker in multiple mode excluding the exercises of the variation, and adds the picks', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: {
        mode: 'multiple',
        exclude: A1_EXERCISES.map((name) => exerciseId(db, name)).join(','),
      },
    });
    await act(async () =>
      deliverPickedIds([exerciseId(db, 'Voador'), exerciseId(db, 'Barra fixa')]),
    );

    expect(exerciseNames().slice(-2)).toEqual(['Voador', 'Barra fixa']);
    const added = within(screen.getByTestId(`exercise-row-${exerciseId(db, 'Voador')}`));
    expect(added.getByText('2 trab.')).toBeOnTheScreen();
  });

  it('reports a picked exercise that does not exist', async () => {
    const db = seededDb();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));

    await act(async () => deliverPickedIds(['unknown']));

    expect(listErrors(db)[0]).toMatchObject({
      screen: 'Editar ficha',
      action: 'adicionar exercícios',
    });
    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(4);
  });

  it('moves an exercise when the list reports a drop', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);
    await openExercisesTab();

    await reorder('exercise-list', 0, 2);

    expect(exerciseNames()).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Leg press 45°',
      'Rosca direta com barra',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(
      getRoutineDraft(db, id)?.draft.variations[0]?.exercises.map((e) => e.exerciseName)[2],
    ).toBe('Leg press 45°');
  });

  it('takes an exercise out of the list with the accessible action "Tirar da ficha"', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();
    expect(exerciseNames()).toContain('Puxada alta pela frente');

    await fireEvent(
      screen.getByRole('button', { name: /^Puxada alta pela frente/ }),
      'accessibilityAction',
      { nativeEvent: { actionName: 'remove' } },
    );

    expect(exerciseNames()).toEqual([
      'Leg press 45°',
      'Remada curvada com barra',
      'Rosca direta com barra',
    ]);
  });
});

describe('RoutineEditorScreen: saving', () => {
  describe('the name field (mockup 222 · option 1, limit A)', () => {
    const LONG = 'Ficha de treino completo para hipertrofia com variações por local';

    it('grows with its text and stops typing at 40 characters', async () => {
      const db = seededDb();
      await renderEditor(db, saveTestRoutine(db, { name: 'Ficha A' }));
      const name = screen.getByLabelText('Nome');
      expect(name).toHaveProp('multiline', true);
      expect(name).toHaveProp('maxLength', 40);
    });

    it('never cuts a stored name longer than the limit', async () => {
      const db = seededDb();
      const long = LONG.padEnd(80, 'x');
      await renderEditor(db, saveTestRoutine(db, { name: long }));
      expect(screen.getByLabelText('Nome')).toHaveProp('maxLength', 80);
    });

    it('keeps the 80 characters of a stored name when another field is saved', async () => {
      const db = seededDb();
      const long = LONG.padEnd(80, 'x');
      const id = saveTestRoutine(db, { name: long });
      await renderEditor(db, id);

      await fireEvent.press(screen.getByRole('radio', { name: 'Dias da semana' }));
      await fireEvent.press(screen.getByRole('togglebutton', { name: 'qui' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

      expect(getRoutineDraft(db, id)?.draft.name).toBe(long);
    });
  });

  it('shows the validation message on the name and does not save', async () => {
    const db = seededDb();
    await renderEditor(db, 'new');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Informe o nome da ficha.')).toBeOnTheScreen();
    expect(listRoutines(db)).toHaveLength(0);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('shows other validation messages in a line outside the scrolling list', async () => {
    const db = seededDb();
    const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await renderEditor(db, 'new');
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Treino');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('A ficha está sem exercícios.');
    // Not in the list's header, which scrolls away: the line stays where it is seen.
    expect(within(screen.getByTestId('exercise-list')).queryByRole('alert')).not.toBeOnTheScreen();
    expect(scroll).not.toHaveBeenCalled();
    expect(listRoutines(db)).toHaveLength(0);

    await openDetailsTab();
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Treino B');
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('switches back to Detalhes to show the name error', async () => {
    const db = seededDb();
    await renderEditor(db, 'new');
    await openExercisesTab();

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Informe o nome da ficha.')).toBeOnTheScreen();
  });

  it('saves from the top bar, shows a toast and goes back', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha Z');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Ficha salva')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(listRoutineVersions(db, id)).toHaveLength(2);
    expect(getRoutineVersion(db, id, 2)?.name).toBe('Ficha Z');
  });

  it('creates a new routine', async () => {
    const db = seededDb();
    await renderEditor(db, 'new');
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha N');
    await openExercisesTab();
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));
    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(listRoutines(db).map((item) => item.name)).toEqual(['Ficha N']);
    expect(screen.getByText('Ficha salva')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('says "Nada mudou" as an aviso', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    const save = jest.spyOn(routinesRepo, 'saveRoutine');
    await renderEditor(db, id);

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expectWarning('Nada mudou');
    expect(save).not.toHaveBeenCalled();
    expect(listRoutineVersions(db, id)).toHaveLength(1);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('reports an unexpected failure to save and stays', async () => {
    const db = seededDb();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const id = saveTestRoutine(db);
    jest.spyOn(routinesRepo, 'saveRoutine').mockImplementation(() => {
      throw new Error('disk full');
    });
    await renderEditor(db, id);
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha Z');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({ screen: 'Editar ficha', action: 'salvar ficha' });
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('RoutineEditorScreen: leaving', () => {
  it('asks before leaving with unsaved changes', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha Z');

    await fireEvent.press(screen.getByLabelText('Voltar'));

    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(screen.getByText('As mudanças feitas nesta ficha serão perdidas.')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar editando' }));
    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Voltar'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes back without asking when nothing changed', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));

    await fireEvent.press(screen.getByLabelText('Voltar'));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('asks the same question on the hardware back button, only once there are changes', async () => {
    const db = seededDb();
    const addListener = jest.spyOn(BackHandler, 'addEventListener');
    await renderEditor(db, saveTestRoutine(db));
    const pressHardwareBack = (): boolean => {
      const handlers = addListener.mock.calls.map(([, handler]) => handler);
      return handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 }) ?? false;
    };
    expect(addListener).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha Z');
    let handled = false;
    await act(async () => {
      handled = pressHardwareBack();
    });

    expect(handled).toBe(true);
    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('does not ask when going on to the picker', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha Z');
    await openExercisesTab();

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('reports a routine that does not exist, goes back and offers no saving', async () => {
    const db = seededDb();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderEditor(db, 'missing-id');

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(listErrors(db)[0]).toMatchObject({ screen: 'Editar ficha', action: 'abrir ficha' });
    expect(screen.queryByRole('button', { name: 'Salvar' })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Mais opções')).not.toBeOnTheScreen();
  });
});

describe('RoutineEditorScreen: menu', () => {
  const openMenu = () => fireEvent.press(screen.getByLabelText('Mais opções'));
  const menuItems = () =>
    screen.getAllByRole('menuitem').map((item) => within(item).getByText(/./));

  it('shows "Excluir ficha" only for a routine never used', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);

    await openMenu();

    expect(menuItems().map((item) => item.props.children)).toEqual([
      'Histórico de alterações',
      'Duplicar ficha',
      'Arquivar ficha',
      'Excluir ficha',
    ]);
  });

  it('does not offer "Excluir ficha" for a routine with a workout', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    startTestWorkout(db, { routineId: id });
    await renderEditor(db, id);

    await openMenu();

    expect(menuItems().map((item) => item.props.children)).toEqual([
      'Histórico de alterações',
      'Duplicar ficha',
      'Arquivar ficha',
    ]);
    expect(screen.queryByRole('menuitem', { name: 'Excluir ficha' })).not.toBeOnTheScreen();
  });

  it('treats a routine with only an absence as never used: start date shown, "Excluir ficha" offered', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    registerAbsence(db, '2026-11-29', id, '2026-11-30');
    await renderEditor(db, id);

    expect(screen.getByLabelText('Começa em')).toBeOnTheScreen();
    await openMenu();
    expect(screen.getByRole('menuitem', { name: 'Excluir ficha' })).toBeOnTheScreen();
  });

  it('leaves out "Excluir ficha" for a routine already used', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    const real = routinesRepo.getRoutineDraft;
    jest.spyOn(routinesRepo, 'getRoutineDraft').mockImplementation((...args) => {
      const found = real(...args);
      return found && { ...found, used: true };
    });
    await renderEditor(db, id);

    await openMenu();

    expect(menuItems().map((item) => item.props.children)).toEqual([
      'Histórico de alterações',
      'Duplicar ficha',
      'Arquivar ficha',
    ]);
  });

  it('opens the history of changes', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Histórico de alterações' }));

    expect(mockPush).toHaveBeenCalledWith(`/routines/${id}/history`);
  });

  it('duplicates the routine, goes back and says so', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Duplicar ficha' }));

    expect(listRoutines(db).map((item) => item.name)).toContain('Ficha C (cópia)');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ficha C (cópia) criada')).toBeOnTheScreen();
  });

  it('names the copy in the toast when duplicating', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);
    const read = jest.spyOn(routinesRepo, 'getRoutineDraft');

    await openMenu();
    read.mockClear();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Duplicar ficha' }));

    expect(screen.getByText('Ficha C (cópia) criada')).toBeOnTheScreen();
    expect(read).not.toHaveBeenCalled();
  });

  it('warns when a routine cannot be duplicated, and stays', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    jest.spyOn(routinesRepo, 'duplicateRoutine').mockImplementation(() => {
      throw new ValidationError('name', 'Já existe uma ficha com esse nome.');
    });
    await renderEditor(db, id);

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Duplicar ficha' }));

    expectWarning('Já existe uma ficha com esse nome.');
    expect(mockBack).not.toHaveBeenCalled();
    expect(listErrors(db)).toHaveLength(0);
  });

  it('warns "Esta ficha já foi usada em treinos e só pode ser arquivada." instead of the error toast', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);
    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Excluir ficha' }));
    // The routine was used from somewhere else while the question was open.
    startTestWorkout(db, { routineId: id });

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    expectWarning('Esta ficha já foi usada em treinos e só pode ser arquivada.');
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    expect(listErrors(db)).toHaveLength(0);
    expect(getRoutineDraft(db, id)).not.toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });

  describe('when telling the other screens fails after the write', () => {
    // The write is committed: it is not a failed write, so nothing goes to the error log.
    const failToTell = (times = 1) => {
      const spy = jest.spyOn(routinesHook, 'notifyRoutinesChanged');
      for (let i = 0; i < times; i += 1) {
        spy.mockImplementationOnce(() => {
          throw new Error('listener failed');
        });
      }
    };

    it('keeps the copy of a duplicated routine and reports no failed write', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      failToTell();

      await openMenu();
      await expect(
        fireEvent.press(screen.getByRole('menuitem', { name: 'Duplicar ficha' })),
      ).rejects.toThrow('listener failed');

      expect(listRoutines(db).map((item) => item.name)).toContain('Ficha C (cópia)');
      expect(listErrors(db)).toHaveLength(0);
      expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    });

    it('keeps the archived routine and reports no failed write', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      failToTell();

      await openMenu();
      await expect(
        fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' })),
      ).rejects.toThrow('listener failed');

      expect(listRoutines(db, { archived: true }).map((item) => item.id)).toEqual([id]);
      expect(listErrors(db)).toHaveLength(0);
      expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    });

    it('keeps the undone archive and reports no failed write', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      await openMenu();
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' }));
      failToTell();

      await expect(
        fireEvent.press(screen.getByRole('button', { name: 'Desfazer' })),
      ).rejects.toThrow('listener failed');

      expect(listRoutines(db).map((item) => item.id)).toEqual([id]);
      expect(listErrors(db)).toHaveLength(0);
    });

    it('keeps the routine deleted and reports no failed write', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      await openMenu();
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Excluir ficha' }));
      failToTell();

      await expect(
        fireEvent.press(screen.getByRole('button', { name: 'Excluir' })),
      ).rejects.toThrow('listener failed');

      expect(getRoutineDraft(db, id)).toBeNull();
      expect(listErrors(db)).toHaveLength(0);
    });
  });

  it('confirms before deleting', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Excluir ficha' }));

    expect(screen.getByText('Excluir a ficha Ficha C?')).toBeOnTheScreen();
    expect(screen.getByText('Isso não pode ser desfeito.')).toBeOnTheScreen();
    expect(getRoutineDraft(db, id)).not.toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByText('Excluir a ficha Ficha C?')).not.toBeOnTheScreen();
    expect(getRoutineDraft(db, id)).not.toBeNull();
    expect(mockBack).not.toHaveBeenCalled();

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Excluir ficha' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    expect(getRoutineDraft(db, id)).toBeNull();
    expect(listRoutineVersions(db, id)).toHaveLength(0);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ficha C excluída')).toBeOnTheScreen();
  });

  it('archives with an undo toast', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' }));

    expect(screen.getByText('Ficha C arquivada')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(listRoutines(db, { archived: true }).map((item) => item.id)).toEqual([id]);
    expect(listRoutines(db)).toHaveLength(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer' }));

    expect(listRoutines(db).map((item) => item.id)).toEqual([id]);
    expect(listRoutines(db, { archived: true })).toHaveLength(0);
  });

  it('says "Ficha A reativada" after undoing the archive of a routine', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha A');
    await renderEditor(db, id);
    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' }));
    expect(screen.getByText('Ficha A arquivada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer' }));

    expect(screen.queryByText('Ficha A arquivada')).not.toBeOnTheScreen();
    expect(screen.getByText('Ficha A reativada')).toBeOnTheScreen();
    expect(screen.getByTestId('toast-icon', { includeHiddenElements: true }).props.className).toBe(
      'lucide lucide-check',
    );
  });

  it('reports a failed archive and stays', async () => {
    const db = seededDb();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const id = ficha(db, 'Ficha C');
    jest.spyOn(routinesRepo, 'archiveRoutine').mockImplementation(() => {
      throw new Error('locked');
    });
    await renderEditor(db, id);

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' }));

    expect(listErrors(db)[0]).toMatchObject({ screen: 'Editar ficha', action: 'arquivar ficha' });
    expect(mockBack).not.toHaveBeenCalled();
  });

  describe('with unsaved changes', () => {
    const editName = () => fireEvent.changeText(screen.getByLabelText('Nome'), 'Outro nome');
    const exitQuestion = () => screen.queryByText('Sair sem salvar?');

    it('asks before duplicating and duplicates the saved routine on "Sair"', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      await editName();

      await openMenu();
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Duplicar ficha' }));

      expect(exitQuestion()).toBeOnTheScreen();
      expect(screen.getByText('As mudanças feitas nesta ficha serão perdidas.')).toBeOnTheScreen();
      expect(listRoutines(db)).toHaveLength(1);
      expect(mockBack).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

      // The copy is of the saved routine: the edited name was not saved.
      expect(listRoutines(db).map((item) => item.name)).toEqual(['Ficha C', 'Ficha C (cópia)']);
      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Ficha C (cópia) criada')).toBeOnTheScreen();
    });

    it('asks before archiving and archives nothing on "Continuar editando"', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      await editName();

      await openMenu();
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' }));
      expect(exitQuestion()).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Continuar editando' }));

      expect(exitQuestion()).not.toBeOnTheScreen();
      expect(listRoutines(db, { archived: true })).toHaveLength(0);
      expect(listRoutines(db)).toHaveLength(1);
      expect(mockBack).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Outro nome');
    });

    it('archives the saved routine, named as saved, on "Sair"', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      await editName();

      await openMenu();
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

      expect(listRoutines(db, { archived: true }).map((item) => item.id)).toEqual([id]);
      expect(screen.getByText('Ficha C arquivada')).toBeOnTheScreen();
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('does not ask for the history, which is forward navigation', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      await editName();

      await openMenu();
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Histórico de alterações' }));

      expect(exitQuestion()).not.toBeOnTheScreen();
      expect(mockPush).toHaveBeenCalledWith(`/routines/${id}/history`);
    });

    it('keeps the delete confirmation as the only question', async () => {
      const db = seededDb();
      const id = ficha(db, 'Ficha C');
      await renderEditor(db, id);
      await editName();

      await openMenu();
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Excluir ficha' }));

      expect(exitQuestion()).not.toBeOnTheScreen();
      expect(screen.getByText('Excluir a ficha Ficha C?')).toBeOnTheScreen();
    });
  });

  it('does not ask before duplicating or archiving when nothing changed', async () => {
    const db = seededDb();
    const id = ficha(db, 'Ficha C');
    await renderEditor(db, id);

    await openMenu();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Arquivar ficha' }));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(listRoutines(db, { archived: true }).map((item) => item.id)).toEqual([id]);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('RoutineEditorScreen: variation names', () => {
  const NAME_FIELD = 'Nome desta variação';

  it('shows the automatic label in the name field and keeps it untouched when nothing is typed', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);
    await openExercisesTab();

    expect(screen.getByLabelText(NAME_FIELD).props.value).toBe('A1');
    expect(screen.getByLabelText(NAME_FIELD).props.maxLength).toBe(20);
    expect(screen.queryByText(/automático/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expectWarning('Nada mudou');
    expect(getRoutineDraft(db, id)?.draft.variations.map((v) => v.name)).toEqual([null, null]);
  });

  it('renames the selected variation and shows the new name on its tab', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'Foco peito');

    expect(screen.getByRole('button', { name: 'Foco peito' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'A1' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'A2' })).toBeOnTheScreen();

    // One field per variation: switching tabs shows the name of the chosen one.
    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));
    expect(screen.getByLabelText(NAME_FIELD).props.value).toBe('A2');
    await fireEvent.press(screen.getByRole('button', { name: 'Foco peito' }));
    expect(screen.getByLabelText(NAME_FIELD).props.value).toBe('Foco peito');
  });

  it('fills the name field and the tabs with the number alone for a routine that is not "Ficha X"', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db, { name: 'Peito e ombro' }));
    await openExercisesTab();

    expect(screen.getByLabelText(NAME_FIELD).props.value).toBe('1');
    expect(screen.getByRole('button', { name: '1' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '2' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Peito e ombro/ })).not.toBeOnTheScreen();
  });

  it('lays the tabs in a single row that scrolls sideways', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    const tabs = screen.getByTestId('variation-tabs');
    expect(tabs.props.horizontal).toBe(true);
    expect(within(tabs).getByLabelText('Duplicar variação')).toBeOnTheScreen();
  });

  it('does not count typing the automatic label back as a change', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'Foco peito');
    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'A1');
    await fireEvent.press(screen.getByLabelText('Voltar'));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('starts a duplicated variation without a name', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();
    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'Foco peito');

    await fireEvent.press(screen.getByLabelText('Duplicar variação'));

    expect(screen.getByRole('button', { name: 'A2' })).toBeSelected();
    expect(screen.getByLabelText(NAME_FIELD).props.value).toBe('A2');
    expect(screen.getByRole('button', { name: 'Foco peito' })).toBeOnTheScreen();
  });

  it('uses the same label in the dialog that removes a variation', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();
    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));
    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'Pernas');

    await fireEvent(screen.getByRole('button', { name: 'Pernas' }), 'longPress');

    expect(screen.getByText('Remover a variação Pernas?')).toBeOnTheScreen();
  });

  it('shows "Dê um nome a esta variação." under the field when it was emptied, on that variation', async () => {
    const db = seededDb();
    const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();
    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));
    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), '');
    // An emptied name still has a tab.
    expect(screen.getByRole('button', { name: 'Variação 2' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'A1' }));
    expect(screen.queryByText('Dê um nome a esta variação.')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByRole('button', { name: 'Variação 2' })).toBeSelected();
    expect(screen.getByText('Dê um nome a esta variação.')).toBeOnTheScreen();
    expect(scroll).toHaveBeenCalledWith({ offset: 0, animated: true });
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'Pernas');
    expect(screen.queryByText('Dê um nome a esta variação.')).not.toBeOnTheScreen();
  });

  it('shows the duplicate-name error under the field', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();
    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));
    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'A1');
    // Both tabs read "A1" now: the first one is the original variation.
    await fireEvent.press(screen.getAllByRole('button', { name: 'A1' })[0]!);

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Já existe uma variação com este nome nesta ficha.')).toBeOnTheScreen();
    // The variation that was renamed (the second tab) is selected again.
    const [original, renamed] = screen.getAllByRole('button', { name: 'A1' });
    expect(original).not.toBeSelected();
    expect(renamed).toBeSelected();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('saves a new name and leaves with "Ficha salva"', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderEditor(db, id);
    await openExercisesTab();
    await fireEvent.changeText(screen.getByLabelText(NAME_FIELD), 'Foco peito');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Ficha salva')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(getRoutineDraft(db, id)?.draft.variations.map((v) => v.name)).toEqual([
      'Foco peito',
      null,
    ]);
  });
});

describe('RoutineEditorScreen: variation switch', () => {
  const SWITCH = 'Variação de ficha';

  it('starts a new routine with the switch off and no variation bar in the Exercícios tab', async () => {
    const db = seededDb();
    await renderEditor(db, 'new');

    expect(screen.getByRole('switch', { name: SWITCH })).not.toBeChecked();
    expect(screen.getByText('versões diferentes da mesma ficha')).toBeOnTheScreen();
    await openExercisesTab();
    expect(screen.queryByTestId('variation-tabs')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Nome desta variação')).not.toBeOnTheScreen();
    expect(screen.queryByText('Variações e exercícios')).not.toBeOnTheScreen();
    expect(screen.queryByText('Variações de ficha')).not.toBeOnTheScreen();
    expect(screen.getByText('EXERCÍCIOS')).toBeOnTheScreen();
  });

  it('labels the exercises with the selected variation (mockup 152 · Option 2)', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));
    await openExercisesTab();

    expect(screen.getByText('EXERCÍCIOS DA VARIAÇÃO A1')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));

    expect(screen.getByText('EXERCÍCIOS DA VARIAÇÃO A2')).toBeOnTheScreen();
  });

  it('shows "Variações de ficha", the tab and the name field once the switch is on, and saving changes nothing', async () => {
    const db = seededDb();
    await renderEditor(db, ficha(db, 'Ficha C'));

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));
    expect(screen.getByRole('switch', { name: SWITCH })).toBeChecked();

    await openExercisesTab();
    expect(screen.getByText('Variações de ficha')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'C' })).toBeSelected();
    expect(screen.getByLabelText('Nome desta variação').props.value).toBe('C');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expectWarning('Nada mudou');
  });

  it('opens with the switch on and the tabs for a routine with two variations', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));

    expect(screen.getByRole('switch', { name: SWITCH })).toBeChecked();
    await openExercisesTab();
    expect(screen.getByRole('button', { name: 'A1' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'A2' })).toBeOnTheScreen();
  });

  it('opens with the switch on for a single variation with its own name', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderEditor(db, id);

    expect(screen.getByRole('switch', { name: SWITCH })).toBeChecked();
    await openExercisesTab();
    expect(screen.getByRole('button', { name: 'Foco peito' })).toBeSelected();
    expect(screen.getByLabelText('Nome desta variação').props.value).toBe('Foco peito');
  });

  it('warns "Apague as outras variações para desligar." and keeps the tabs with two variations', async () => {
    const db = seededDb();
    await renderEditor(db, saveTestRoutine(db));

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));

    expectWarning('Apague as outras variações para desligar.');
    expect(screen.getByRole('switch', { name: SWITCH })).toBeChecked();
    await openExercisesTab();
    expect(screen.getByRole('button', { name: 'A2' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('turns off a single named variation and saves it without the name', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderEditor(db, id);

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));

    expect(screen.getByRole('switch', { name: SWITCH })).not.toBeChecked();
    await openExercisesTab();
    expect(screen.queryByTestId('variation-tabs')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Ficha salva')).toBeOnTheScreen();
    expect(getRoutineDraft(db, id)?.draft.variations.map((v) => v.name ?? null)).toEqual([null]);

    await openDetailsTab();
    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));
    await openExercisesTab();

    expect(screen.getByLabelText('Nome desta variação').props.value).toBe('C');
  });

  it('shows the custom name again after the switch is turned off and on, and saving changes nothing', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderEditor(db, id);

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));
    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));
    await openExercisesTab();

    expect(screen.getByRole('button', { name: 'Foco peito' })).toBeSelected();
    expect(screen.getByLabelText('Nome desta variação').props.value).toBe('Foco peito');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expectWarning('Nada mudou');
  });

  it('leaves "Nada mudou" after on, off and on again on a routine without names', async () => {
    const db = seededDb();
    await renderEditor(db, ficha(db, 'Ficha C'));

    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));
    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));
    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));

    expect(screen.getByRole('switch', { name: SWITCH })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expectWarning('Nada mudou');
  });

  it('names the variation in the messages again once there are two', async () => {
    const db = seededDb();
    await renderEditor(db, 'new');
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha D');
    await fireEvent.press(screen.getByRole('switch', { name: SWITCH }));
    await openExercisesTab();
    await fireEvent.press(screen.getByLabelText('Duplicar variação'));

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('A variação D1 está sem exercícios.');
  });
});
