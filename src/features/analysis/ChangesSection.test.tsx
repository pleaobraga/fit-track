import { fireEvent, screen, within } from '@testing-library/react-native';

import { workDiff } from '@/domain/analysis/comparison';
import type { ExerciseChange, WorkoutChanges } from '@/domain/analysis/workoutChanges';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { layoutEvent } from '@/testing/scrollViewProbe';

import { ChangesSection } from './ChangesSection';

const HIDDEN = { includeHiddenElements: true };

const kg = (value: number) => value * 1000;

const change = (
  name: string,
  groupName: string,
  delta: number | null,
  reason: [string, boolean][],
  spoken = name,
): ExerciseChange => ({
  exerciseId: `ex-${name}`,
  name,
  groupName,
  before: delta === null ? null : kg(1000),
  after: delta === null ? null : kg(1000 + delta),
  diff: delta === null ? null : workDiff(kg(delta)),
  reason: reason.map(([text, strong]) => ({ text, strong })),
  spoken,
});

// Ficha B, 24/11 against 18/11 (mockup 195, option 2).
const changes: WorkoutChanges = {
  previousDate: '2026-11-18',
  total: workDiff(kg(-167)),
  groups: [
    {
      groupName: 'Costas',
      before: kg(4490),
      after: kg(4405),
      timedOnly: false,
      diff: workDiff(kg(-85)),
      exercises: [
        change(
          'Remada curvada com barra',
          'Costas',
          -292,
          [
            ['3 → 2 séries', true],
            ['carga 55 → 57,5 kg', false],
          ],
          'Remada curvada com barra, 292 kg a menos, 3 para 2 séries, carga 55 para 57,5 kg',
        ),
        change('Puxada alta pela frente', 'Costas', 135, [
          ['carga 60 → 62,5 kg', true],
          ['29 → 30 reps', false],
        ]),
      ],
    },
    {
      groupName: 'Bíceps',
      before: kg(1189),
      after: kg(1107),
      timedOnly: false,
      diff: workDiff(kg(-82)),
      exercises: [change('Rosca martelo', 'Bíceps', 0, [['carga e reps iguais', false]])],
    },
    {
      groupName: 'Abdômen',
      before: 0,
      after: 0,
      timedOnly: true,
      diff: workDiff(0),
      exercises: [change('Prancha', 'Abdômen', null, [['tempo 2:30 → 2:45', true]])],
    },
  ],
};

async function renderSection(value: WorkoutChanges | null = changes) {
  const handlers = {
    onOpenExercise: jest.fn(),
    onOpenGroup: jest.fn(),
    onOpenRoutine: jest.fn(),
  };
  await renderWithProviders(<ChangesSection changes={value} routineName="Ficha B" {...handlers} />);
  return handlers;
}

describe('ChangesSection', () => {
  it('heads the section with the previous date and the total difference', async () => {
    await renderSection();
    expect(screen.getByText('COMPARADO COM 18/11')).toBeOnTheScreen();
    const total = screen.getByTestId('changes-total');
    expect(within(total).getByText('167 kg')).toBeOnTheScreen();
    expect(within(total).getByTestId('diff-down', { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws one card per group, in order, whose header opens the group', async () => {
    const { onOpenGroup } = await renderSection();
    const headers = screen.getAllByTestId(/^changes-group-/);
    expect(headers.map((header) => header.props.testID)).toEqual([
      'changes-group-Costas',
      'changes-group-Bíceps',
      'changes-group-Abdômen',
    ]);
    const costas = screen.getByTestId('changes-group-Costas');
    expect(within(costas).getByText('Costas')).toBeOnTheScreen();
    expect(within(costas).getByText('4.490 → 4.405 kg')).toBeOnTheScreen();
    expect(within(costas).getByText('85 kg')).toBeOnTheScreen();
    // The tag sits in the middle of the header, beside the totals, not at its top.
    expect(within(costas).getByTestId('group-tag-box')).toHaveStyle({ alignSelf: 'center' });
    await fireEvent.press(costas);
    expect(onOpenGroup).toHaveBeenCalledWith('Costas');
  });

  it('gives each exercise its reason and difference, without + or −, and opens it', async () => {
    const { onOpenExercise } = await renderSection();
    const row = screen.getByLabelText(
      'Remada curvada com barra, 292 kg a menos, 3 para 2 séries, carga 55 para 57,5 kg',
    );
    expect(within(row).getByText('292 kg')).toBeOnTheScreen();
    expect(within(row).getByText(/3 → 2 séries/)).toBeOnTheScreen();
    expect(within(row).getByText(/carga 55 → 57,5 kg/)).toBeOnTheScreen();
    expect(screen.queryByText(/[−+]\d/)).toBeNull();
    // 58 dp, as drawn in mockup 195: above the 48 dp of a touch target.
    expect(row).toHaveStyle({ minHeight: 58 });
    await fireEvent.press(row);
    expect(onOpenExercise).toHaveBeenCalledWith('ex-Remada curvada com barra');
  });

  it('says a timed group is outside the work and draws a dash for its exercise', async () => {
    await renderSection();
    const abdomen = screen.getByTestId('changes-group-Abdômen');
    expect(within(abdomen).getByText('por tempo, fora do trabalho')).toBeOnTheScreen();
    const row = screen.getByLabelText('Prancha');
    expect(within(row).getByText('–')).toBeOnTheScreen();
  });

  it('ends with the way to the evolution of the routine', async () => {
    const { onOpenRoutine } = await renderSection();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver a evolução da Ficha B' }));
    expect(onOpenRoutine).toHaveBeenCalled();
  });

  it('keeps only the way to the evolution when there is no previous time', async () => {
    await renderSection(null);
    expect(screen.queryByText(/COMPARADO COM/)).toBeNull();
    expect(screen.queryAllByTestId(/^changes-group-/)).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Ver a evolução da Ficha B' })).toBeOnTheScreen();
  });

  it('cuts a long routine name in the evolution link at two lines (mockup 221)', async () => {
    await renderSection();
    expect(screen.getByText('Ver a evolução da Ficha B')).toHaveProp('numberOfLines', 2);
  });

  it('lets the group tag give way and keeps the totals whole (mockup 221)', async () => {
    await renderSection();
    const head = within(screen.getByTestId('changes-group-Costas'));
    expect(head.getByTestId('group-tag-box')).toHaveStyle({ flexShrink: 1 });
    expect(head.getByText('4.490 → 4.405 kg')).toHaveStyle({ flexShrink: 0 });
  });

  describe('the whole text of a cut name (mockup 223)', () => {
    const remada = 'changes-exercise-Remada curvada com barra';

    it('opens an exercise name on a long press of its row when it is cut', async () => {
      const { onOpenExercise } = await renderSection();
      await measureLines(`${remada}-name-measure`, 2);
      await fireEvent(screen.getByTestId(remada), 'longPress');
      expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
      expect(onOpenExercise).not.toHaveBeenCalled();
    });

    it('does nothing on a long press of a whole exercise name', async () => {
      await renderSection();
      await measureLines(`${remada}-name-measure`, 1);
      await fireEvent(screen.getByTestId(remada), 'longPress');
      expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
    });

    it('opens the group name on a long press of the header when its tag is cut', async () => {
      await renderSection();
      const head = within(screen.getByTestId('changes-group-Costas'));
      await fireEvent(head.getByTestId('group-tag-box'), 'layout', layoutEvent(0, 60));
      await fireEvent(head.getByTestId('group-tag-measure', HIDDEN), 'layout', layoutEvent(0, 140));
      await fireEvent(screen.getByTestId('changes-group-Costas'), 'longPress');
      expect(screen.getByText('GRUPO MUSCULAR')).toBeOnTheScreen();
    });

    it('does nothing on a long press of the header when its tag is whole', async () => {
      await renderSection();
      const head = within(screen.getByTestId('changes-group-Costas'));
      await fireEvent(head.getByTestId('group-tag-box'), 'layout', layoutEvent(0, 60));
      await fireEvent(head.getByTestId('group-tag-measure', HIDDEN), 'layout', layoutEvent(0, 60));
      await fireEvent(screen.getByTestId('changes-group-Costas'), 'longPress');
      expect(screen.queryByText('GRUPO MUSCULAR')).not.toBeOnTheScreen();
    });
  });
});
