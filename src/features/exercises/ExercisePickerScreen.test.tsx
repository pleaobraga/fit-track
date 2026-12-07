import { fireEvent, screen, within } from '@testing-library/react-native';
import { Pressable, StyleSheet, Text } from 'react-native';

import { archiveExercise, listExercises } from '@/db/repositories/exercises';
import { seedDatabase } from '@/db/seed';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import ExerciseFormScreen from './ExerciseFormScreen';
import ExercisePickerScreen from './ExercisePickerScreen';
import { usePickerResult, type PickerMode } from './pickerResult';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: {
  mode?: string;
  exclude?: string;
  title?: string;
  excludedNote?: string;
  id?: string;
  name?: string;
} = {};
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
  mockParams = {};
});

function seededDb(): Db {
  const db = createTestDb();
  seedDatabase(db);
  return db;
}

function find(db: Db, name: string) {
  const found = listExercises(db).find((item) => item.name === name);
  if (!found) throw new Error(`Exercise not found: ${name}`);
  return found;
}

/** Stands in for the screen that opens the picker (the routine editor). */
function Opener({
  onPick,
  mode,
  exclude,
  title,
}: {
  onPick: (ids: string[]) => void;
  mode: PickerMode;
  exclude: string[];
  title?: string;
}) {
  const { open } = usePickerResult(onPick);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open({ mode, exclude, ...(title !== undefined ? { title } : {}) })}
    >
      <Text>Abrir seletor</Text>
    </Pressable>
  );
}

/** Opens the picker the way a caller does, then shows the picker with the parameters it got. */
async function openPicker(
  db: Db,
  {
    mode = 'multiple',
    exclude = [],
    title,
  }: { mode?: PickerMode; exclude?: string[]; title?: string } = {},
) {
  const onPick = jest.fn();
  mockParams = {
    mode,
    ...(title !== undefined ? { title } : {}),
    ...(exclude.length > 0 ? { exclude: exclude.join(',') } : {}),
  };
  await renderWithProviders(
    <>
      <Opener onPick={onPick} mode={mode} exclude={exclude} title={title} />
      <ExercisePickerScreen />
    </>,
    { db },
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Abrir seletor' }));
  return { onPick };
}

const row = (id: string) => screen.getByTestId(`picker-row-${id}`);

describe('ExercisePickerScreen', () => {
  it('opens through the opener with the mode and the excluded ids', async () => {
    const db = seededDb();
    const a = find(db, 'Remada baixa na polia');
    const b = find(db, 'Remada cavalinho');
    await openPicker(db, { mode: 'single', exclude: [a.id, b.id] });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'single', exclude: `${a.id},${b.id}` },
    });
  });

  it('is titled "Adicionar exercício" in multiple mode', async () => {
    await openPicker(seededDb(), { mode: 'multiple' });
    expect(screen.getByText('Adicionar exercício')).toBeOnTheScreen();
    expect(screen.queryByText('Trocar exercício')).not.toBeOnTheScreen();
  });

  it('is titled "Trocar exercício" in single mode', async () => {
    await openPicker(seededDb(), { mode: 'single' });
    expect(screen.getByText('Trocar exercício')).toBeOnTheScreen();
    expect(screen.queryByText('Adicionar exercício')).not.toBeOnTheScreen();
  });

  it('shows the given title, and "Trocar exercício" / "Adicionar exercício" without one', async () => {
    await openPicker(seededDb(), { mode: 'single', title: 'Escolher exercício' });
    expect(screen.getByText('Escolher exercício')).toBeOnTheScreen();
    expect(screen.queryByText('Trocar exercício')).not.toBeOnTheScreen();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'single', title: 'Escolher exercício' },
    });
  });

  it('shows the given title in multiple mode too', async () => {
    await openPicker(seededDb(), { mode: 'multiple', title: 'Escolher exercícios' });
    expect(screen.getByText('Escolher exercícios')).toBeOnTheScreen();
    expect(screen.queryByText('Adicionar exercício')).not.toBeOnTheScreen();
  });

  it('keeps the usual title when the title parameter is empty', async () => {
    await openPicker(seededDb(), { mode: 'single', title: '' });
    expect(screen.getByText('Trocar exercício')).toBeOnTheScreen();
  });

  it('lets a drag on the list close the keyboard', async () => {
    await openPicker(seededDb());
    expect(screen.getByTestId('picker-list')).toHaveProp('keyboardDismissMode', 'on-drag');
  });

  it('opens with the keyboard closed: the search waits for a tap (point 9 of the full test)', async () => {
    await openPicker(seededDb());
    expect(screen.getByPlaceholderText('Buscar exercício')).not.toHaveProp('autoFocus', true);
  });

  it('does not list archived exercises', async () => {
    const db = seededDb();
    const archived = find(db, 'Remada cavalinho');
    archiveExercise(db, archived.id);
    await openPicker(db);
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'cavalinho');
    expect(screen.queryByTestId(`picker-row-${archived.id}`)).not.toBeOnTheScreen();
  });

  it('highlights the matching part of each name', async () => {
    const db = seededDb();
    await openPicker(db);
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'rem');

    const rows = screen.getAllByTestId(/^picker-row-/);
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((item) => {
      const hit = within(item).getAllByText('Rem')[0];
      expect(StyleSheet.flatten(hit?.props.style).color).toBe(colors.accent);
    });
  });

  it('filters by muscle group, "Todos" first', async () => {
    const db = seededDb();
    await openPicker(db);
    const chips = within(screen.getByTestId('group-filter'))
      .getAllByRole('button')
      .map((chip) => within(chip).getByText(/.+/).props.children as string);
    expect(chips.slice(0, 3)).toEqual(['Todos', 'Peito', 'Costas']);

    await fireEvent.press(screen.getByRole('button', { name: 'Costas' }));
    const rows = screen.getAllByTestId(/^picker-row-/);
    expect(rows).toHaveLength(13);
    rows.forEach((item) => expect(within(item).getByText('Costas')).toBeOnTheScreen());
  });

  it('adds several exercises at once, in the order they were checked', async () => {
    const db = seededDb();
    const first = find(db, 'Remada cavalinho');
    const second = find(db, 'Remada baixa na polia');
    const { onPick } = await openPicker(db);
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'remada');

    expect(screen.getByRole('button', { name: 'Adicionar exercícios' })).toBeDisabled();

    await fireEvent.press(row(first.id));
    await fireEvent.press(row(second.id));
    expect(row(first.id)).toBeChecked();
    expect(row(second.id)).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar 2 exercícios' }));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith([first.id, second.id]);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('unchecks an exercise when it is tapped again', async () => {
    const db = seededDb();
    const first = find(db, 'Remada cavalinho');
    const second = find(db, 'Remada baixa na polia');
    const { onPick } = await openPicker(db);
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'remada');

    await fireEvent.press(row(first.id));
    await fireEvent.press(row(second.id));
    await fireEvent.press(row(first.id));
    expect(row(first.id)).not.toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar 1 exercício' }));

    expect(onPick).toHaveBeenCalledWith([second.id]);
  });

  it('uses the singular for one', async () => {
    const db = seededDb();
    await openPicker(db);
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'cavalinho');
    await fireEvent.press(row(find(db, 'Remada cavalinho').id));

    expect(screen.getByText('Adicionar 1 exercício')).toBeOnTheScreen();
  });

  it('counts the checked ones as "N selec." in a tinted pill with no border (mockup 155 · Option 2)', async () => {
    const db = seededDb();
    await openPicker(db);
    expect(screen.queryByText(/selec\./)).not.toBeOnTheScreen();
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'remada');
    await fireEvent.press(row(find(db, 'Remada cavalinho').id));
    await fireEvent.press(row(find(db, 'Remada baixa na polia').id));

    expect(screen.getByText('2 selec.')).toHaveStyle({ color: colors.accent });
    const pill = screen.getByTestId('picker-count');
    expect(pill).toHaveStyle({ backgroundColor: colors.accentTile, borderWidth: 0 });
  });

  it('keeps what was checked when the search changes', async () => {
    const db = seededDb();
    const chosen = find(db, 'Remada cavalinho');
    const { onPick } = await openPicker(db);
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'cavalinho');
    await fireEvent.press(row(chosen.id));
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'voador');
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar 1 exercício' }));

    expect(onPick).toHaveBeenCalledWith([chosen.id]);
  });

  it('disables exercises already in the routine', async () => {
    const db = seededDb();
    const taken = find(db, 'Remada cavalinho');
    const free = find(db, 'Remada baixa na polia');
    await openPicker(db, { exclude: [taken.id] });
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'remada');

    expect(within(row(taken.id)).getByText('já está nesta ficha')).toBeOnTheScreen();
    // The match is a real, dimmer colour: `opacity` on nested text is ignored on Android.
    const dimmedHit = within(row(taken.id)).getByText('Remada');
    expect(StyleSheet.flatten(dimmedHit.props.style).color).toBe(colors.accentDim);
    const liveHit = within(row(free.id)).getByText('Remada');
    expect(StyleSheet.flatten(liveHit.props.style).color).toBe(colors.accent);
    expect(screen.getAllByText('já está nesta ficha')).toHaveLength(1);
    expect(screen.queryByTestId(`picker-check-${taken.id}`)).not.toBeOnTheScreen();
    expect(screen.getByTestId(`picker-check-${free.id}`)).toBeOnTheScreen();

    await fireEvent.press(row(taken.id));
    expect(row(taken.id)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Adicionar exercícios' })).toBeDisabled();
  });

  it('says why an excluded row cannot be chosen when the caller gives the reason', async () => {
    const db = seededDb();
    const timed = find(db, 'Remada cavalinho');
    mockParams = { mode: 'single', exclude: timed.id, excludedNote: 'medido por tempo' };
    await renderWithProviders(<ExercisePickerScreen />, { db });
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'remada');

    expect(within(row(timed.id)).getByText('medido por tempo')).toBeOnTheScreen();
    expect(screen.queryByText('já está nesta ficha')).not.toBeOnTheScreen();
    expect(row(timed.id)).toBeDisabled();
  });

  it('offers to create the exercise when nothing matches', async () => {
    const db = seededDb();
    await openPicker(db);
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'puxada invertida');

    expect(screen.getByText('Nenhum exercício encontrado')).toBeOnTheScreen();
    expect(
      screen.getByText('Não há exercício com "puxada invertida" no seu cadastro.'),
    ).toBeOnTheScreen();
    mockPush.mockReset();
    await fireEvent.press(screen.getByRole('button', { name: 'Criar "Puxada invertida"' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/exercises/new',
      params: { name: 'Puxada invertida' },
    });
  });

  it('returns right away in single mode', async () => {
    const db = seededDb();
    const chosen = find(db, 'Remada cavalinho');
    const { onPick } = await openPicker(db, { mode: 'single' });
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'cavalinho');

    expect(screen.queryByRole('button', { name: /^Adicionar/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId(`picker-check-${chosen.id}`)).not.toBeOnTheScreen();
    await fireEvent.press(row(chosen.id));

    expect(onPick).toHaveBeenCalledWith([chosen.id]);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes back from the top bar without delivering anything', async () => {
    const { onPick } = await openPicker(seededDb());
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });
});

/** The picker and the exercise form on screen together, as they are while the form is open. */
async function openPickerWithForm(db: Db, mode: PickerMode) {
  const onPick = jest.fn();
  mockParams = { mode, name: 'Puxada invertida' };
  await renderWithProviders(
    <>
      <Opener onPick={onPick} mode={mode} exclude={[]} />
      <ExercisePickerScreen />
      <ExerciseFormScreen />
    </>,
    { db },
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Abrir seletor' }));
  await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'puxada invertida');
  await fireEvent.press(screen.getByRole('button', { name: 'Criar "Puxada invertida"' }));
  await fireEvent.press(
    within(screen.getByTestId('group-picker')).getByRole('button', { name: 'Costas' }),
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
  return { onPick };
}

describe('ExercisePickerScreen: creating an exercise', () => {
  it('brings the new exercise back already checked in multiple mode', async () => {
    const db = seededDb();
    const { onPick } = await openPickerWithForm(db, 'multiple');

    const created = find(db, 'Puxada invertida');
    expect(created.group.name).toBe('Costas');
    expect(onPick).not.toHaveBeenCalled();
    expect(row(created.id)).toBeChecked();

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar 1 exercício' }));
    expect(onPick).toHaveBeenCalledWith([created.id]);
  });

  it('delivers the new exercise at once and closes in single mode', async () => {
    const db = seededDb();
    const { onPick } = await openPickerWithForm(db, 'single');

    const created = find(db, 'Puxada invertida');
    expect(onPick).toHaveBeenCalledWith([created.id]);
    // The form closes itself and so does the picker underneath it.
    expect(mockBack).toHaveBeenCalledTimes(2);
  });
});
