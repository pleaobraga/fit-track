import { fireEvent, screen, within } from '@testing-library/react-native';

import { saveRoutine, listRoutineVersions } from '@/db/repositories/routines';
import { formatDateTime } from '@/domain/dates';
import type { RoutineDraft } from '@/domain/routines/types';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';
import { routineDraft, seededDb, workSet } from '@/testing/routineFixtures';

import RoutineHistoryScreen from './RoutineHistoryScreen';

const mockBack = jest.fn();
let mockParams: { id?: string | string[] } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

beforeEach(() => {
  mockBack.mockReset();
  mockParams = {};
});

afterEach(() => jest.restoreAllMocks());

const FIRST_SAVE = new Date(2026, 9, 4, 18, 20).getTime();
const SECOND_SAVE = new Date(2026, 10, 22, 19, 10).getTime();

/** "Ficha A" saved twice: version 1 as the fixture has it, version 2 with other rest, repetition and sets. */
function twoVersions(db: ReturnType<typeof seededDb>) {
  const first = routineDraft(db);
  const { id } = saveRoutine(db, { draft: first }, FIRST_SAVE);
  const [a1, a2] = first.variations;
  const [leg, ...others] = a1?.exercises ?? [];
  if (!a1 || !a2 || !leg) throw new Error('fixture without exercises');
  const second: RoutineDraft = {
    ...first,
    restSeconds: 90,
    recurrence: { type: 'weekdays', weekdays: [1, 3, 5] },
    variations: [{ exercises: [{ ...leg, sets: [...leg.sets, workSet] }, ...others] }, a2],
  };
  saveRoutine(db, { id, draft: second }, SECOND_SAVE);
  return id;
}

async function renderHistory(db: ReturnType<typeof seededDb>, id: string | string[]) {
  mockParams = { id };
  await renderWithProviders(<RoutineHistoryScreen />, { db });
}

describe('RoutineHistoryScreen', () => {
  it('lists the versions newest first with date, time, summary and the mark on the current one', async () => {
    const db = seededDb();
    const id = twoVersions(db);
    await renderHistory(db, id);

    const [second, first] = listRoutineVersions(db, id);
    expect(second?.version).toBe(2);
    expect(screen.getByText('Histórico')).toBeOnTheScreen();
    expect(screen.getByTestId('history-routine-name')).toHaveTextContent('Ficha A');
    expect(screen.getByTestId('history-routine-name')).toHaveProp('numberOfLines', 2);
    expect(screen.getByText('Versão 2')).toBeOnTheScreen();
    expect(screen.getByText('Versão 1')).toBeOnTheScreen();
    expect(formatDateTime(SECOND_SAVE)).toBe('22/11/2026, 19:10');
    expect(screen.getByText('22/11/2026, 19:10')).toBeOnTheScreen();
    expect(screen.getByText('04/10/2026, 18:20')).toBeOnTheScreen();
    for (const sentence of [...(second?.summary ?? []), ...(first?.summary ?? [])]) {
      expect(screen.getByText(sentence)).toBeOnTheScreen();
    }
    expect(screen.getByText('Ficha criada com 5 exercícios.')).toBeOnTheScreen();
    expect(second?.summary.length).toBeGreaterThan(1);

    expect(screen.getAllByText('atual')).toHaveLength(1);
    const texts = screen.getAllByText(/^(Versão \d|atual)$/).map((node) => node.props.children);
    expect(texts).toEqual(['Versão 2', 'atual', 'Versão 1']);
  });

  it('draws each version as a card and "atual" as a tinted tag (mockup 171)', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));

    const cards = screen.getAllByTestId('version-card');
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card).toHaveStyle({ backgroundColor: colors.surface1, borderColor: colors.line1 });
    }
    expect(within(cards[0]!).getByTestId('version-current')).toHaveStyle({
      backgroundColor: colors.accentTile,
    });
    expect(within(cards[1]!).queryByTestId('version-current')).not.toBeOnTheScreen();
  });

  it('shows the note about old workouts under the versions, in a recessed box', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));

    expect(screen.getByTestId('history-note')).toHaveStyle({ backgroundColor: colors.surface0 });
    expect(
      screen.getByText(
        'Os treinos antigos continuam mostrando a ficha como ela era no dia em que foram feitos.',
      ),
    ).toBeOnTheScreen();
  });

  it('shows the routine as it was in a version, read-only, when the version is tapped', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));
    expect(screen.queryByText('Descanso entre séries')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Versão 1'));

    expect(screen.getByText('Descanso entre séries')).toBeOnTheScreen();
    expect(screen.getByText('01:00')).toBeOnTheScreen();
    expect(screen.getByText('a cada 4 dias')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('A2')).toBeOnTheScreen();
    expect(screen.getByText('Leg press 45°')).toBeOnTheScreen();
    expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
    expect(screen.getAllByText('1 aquec. + 2 trab.')).toHaveLength(5);
    expect(screen.getAllByText('Quadríceps').length).toBeGreaterThan(0);
    // Only the back button and the two versions can be pressed: nothing in the detail is editable.
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByDisplayValue('Ficha A')).not.toBeOnTheScreen();
  });

  it('shows the rename line in the routine history and the name in the version snapshot', async () => {
    const db = seededDb();
    const first = routineDraft(db);
    const { id } = saveRoutine(db, { draft: first }, FIRST_SAVE);
    const [a1, a2] = first.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    saveRoutine(
      db,
      { id, draft: { ...first, variations: [{ ...a1, name: 'Foco peito' }, a2] } },
      SECOND_SAVE,
    );
    await renderHistory(db, id);

    expect(screen.getByText('Variação A1 passou a se chamar Foco peito.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Versão 2'));
    expect(screen.getByText('Foco peito')).toBeOnTheScreen();
    expect(screen.getByText('A2')).toBeOnTheScreen();
    expect(screen.queryByText('A1')).not.toBeOnTheScreen();

    // The version before the rename still reads A1.
    await fireEvent.press(screen.getByText('Versão 1'));
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.queryByText('Foco peito')).not.toBeOnTheScreen();
  });

  it('shows the version tapped, not the current routine', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));

    await fireEvent.press(screen.getByText('Versão 2'));

    expect(screen.getByText('01:30')).toBeOnTheScreen();
    expect(screen.getByText('toda seg, qua e sex')).toBeOnTheScreen();
    expect(screen.queryByText('a cada 4 dias')).not.toBeOnTheScreen();
    expect(screen.getByText('1 aquec. + 3 trab.')).toBeOnTheScreen();
  });

  it('shows one version at a time and closes it when tapped again', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));

    await fireEvent.press(screen.getByText('Versão 1'));
    await fireEvent.press(screen.getByText('Versão 2'));

    expect(screen.queryByText('a cada 4 dias')).not.toBeOnTheScreen();
    expect(screen.getByText('toda seg, qua e sex')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Versão 2'));

    expect(screen.queryByText('toda seg, qua e sex')).not.toBeOnTheScreen();
    expect(screen.queryByText('Descanso entre séries')).not.toBeOnTheScreen();
  });

  it('says the rest is not defined', async () => {
    const db = seededDb();
    const { id } = saveRoutine(db, { draft: routineDraft(db, { restSeconds: null }) });
    await renderHistory(db, id);

    await fireEvent.press(screen.getByText('Versão 1'));

    expect(screen.getByText('não definido')).toBeOnTheScreen();
  });

  it('names a routine that does not start with "Ficha" in the title', async () => {
    const db = seededDb();
    const { id } = saveRoutine(db, { draft: routineDraft(db, { name: 'Peito e tríceps' }) });
    await renderHistory(db, id);

    expect(screen.getByTestId('history-routine-name')).toHaveTextContent('Peito e tríceps');
  });

  it('reads the id when the route gives it as a list', async () => {
    const db = seededDb();
    await renderHistory(db, [twoVersions(db)]);

    expect(screen.getByText('Versão 2')).toBeOnTheScreen();
  });

  it('goes back with the back button', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes back once when the routine has no versions', async () => {
    const db = seededDb();
    await renderHistory(db, 'no-such-routine');

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/^Versão/)).not.toBeOnTheScreen();
  });

  it('opens the whole name when the cut title is tapped (mockup 223)', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));
    await measureLines('history-routine-name-measure', 4);
    await fireEvent.press(screen.getByTestId('history-routine-name'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing when the title is not cut (mockup 223)', async () => {
    const db = seededDb();
    await renderHistory(db, twoVersions(db));
    await measureLines('history-routine-name-measure', 1);
    await fireEvent.press(screen.getByTestId('history-routine-name'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
