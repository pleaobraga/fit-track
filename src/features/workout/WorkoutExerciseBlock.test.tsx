import { fireEvent, render, screen, within } from '@testing-library/react-native';

import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';
import { colors } from '@/theme/tokens';

import { WorkoutExerciseBlock } from './WorkoutExerciseBlock';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';

function set(id: string, kind: WorkoutSet['kind'], done: [number, number] | null): WorkoutSet {
  return {
    id,
    kind,
    measure: 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    loadGrams: done ? done[0] : null,
    reps: done ? done[1] : null,
    seconds: null,
    completedAt: done ? 1 : null,
    loadType: 'total',
  };
}

const exercise: WorkoutExercise = {
  id: 'we1',
  exerciseId: 'e1',
  exerciseName: 'Remada curvada com barra',
  groupName: 'Costas',
  originalExerciseName: null,
  defaultMeasure: 'reps',
  defaultLoadType: 'total',
  skipped: false,
  sets: [set('s1', 'warmup', [30_000, 10]), set('s2', 'work', null), set('s3', 'work', null)],
};

const column = (setId: string) => within(screen.getByTestId(`plate-bar-we1-item-${setId}`));
const expandLoads = () => fireEvent.press(screen.getByRole('button', { name: 'Cargas' }));

function timedSet(id: string, seconds: number | null): WorkoutSet {
  return {
    ...set(id, 'work', null),
    measure: 'time',
    loadGrams: seconds === null ? null : 0,
    seconds,
    completedAt: seconds === null ? null : 1,
  };
}

describe('WorkoutExerciseBlock: done check and rail (D9, mockup 148)', () => {
  const allDone: WorkoutExercise = {
    ...exercise,
    sets: [set('s1', 'warmup', [30_000, 10]), set('s2', 'work', [50_000, 8])],
  };

  it('puts no check before the name, even with every set done (removed on 07/12/2026)', async () => {
    await render(
      <WorkoutExerciseBlock exercise={allDone} highlighted={false} onPress={jest.fn()} />,
    );
    expect(screen.queryByTestId('exercise-done-check')).toBeNull();
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
  });

  it('draws a 3 dp accent rail on the exercise of the turn only', async () => {
    const { rerender } = await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted onPress={jest.fn()} />,
    );
    expect(screen.getByTestId('exercise-rail')).toHaveStyle({
      width: 3,
      backgroundColor: colors.accent,
    });
    await rerender(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );
    expect(screen.queryByTestId('exercise-rail')).toBeNull();
  });
});

describe('WorkoutExerciseBlock: a lower card (mockup 186 · option 2)', () => {
  it('has 8 dp above, 6 dp between the rows and 11 dp below, room for the 48 dp touch of "Cargas"', async () => {
    await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );
    expect(screen.getByTestId('workout-exercise-Remada curvada com barra')).toHaveStyle({
      paddingTop: 8,
      paddingBottom: 11,
    });
    expect(screen.getByTestId('exercise-summary-row')).toHaveStyle({ marginTop: 6 });
  });

  it('draws "Cargas" 26 dp tall, its touch still reaching 48 dp', async () => {
    await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );
    const cargas = screen.getByRole('button', { name: 'Cargas' });
    expect(cargas).toHaveStyle({ minHeight: 26, paddingVertical: 0 });
    expect(cargas.props.hitSlop).toBe(11);
  });
});

describe('WorkoutExerciseBlock', () => {
  it('shows the timed exercise in the summary block with "carga tempo"', async () => {
    const plank: WorkoutExercise = {
      ...exercise,
      id: 'we2',
      exerciseName: 'Prancha',
      defaultMeasure: 'time',
      sets: [timedSet('p1', 50), timedSet('p2', 70), timedSet('p3', null)],
    };
    await render(<WorkoutExerciseBlock exercise={plank} highlighted={false} onPress={jest.fn()} />);
    await expandLoads();

    const plankColumn = (setId: string) =>
      within(screen.getByTestId(`plate-bar-we2-item-${setId}`));
    // One table (mockup 183): the row names once, on the left; a set a column.
    expect(screen.getByText('carga')).toBeOnTheScreen();
    expect(screen.getByText('tempo')).toBeOnTheScreen();
    expect(plankColumn('p1').getByText('0:50')).toBeOnTheScreen();
    expect(plankColumn('p2').getByText('1:10')).toBeOnTheScreen();
    expect(plankColumn('p3').getAllByText('–')).toHaveLength(2);
    expect(screen.queryByText('reps')).toBeNull();
  });

  it('keeps sets of both measures in one exercise: "reps" on the left, the time as a clock', async () => {
    const mixed: WorkoutExercise = {
      ...exercise,
      sets: [set('s1', 'work', [30_000, 10]), timedSet('s2', 45)],
    };
    await render(<WorkoutExerciseBlock exercise={mixed} highlighted={false} onPress={jest.fn()} />);
    await expandLoads();
    expect(screen.getByText('reps')).toBeOnTheScreen();
    expect(screen.queryByText('tempo')).toBeNull();
    expect(column('s1').getByText('10')).toBeOnTheScreen();
    expect(column('s2').getByText('0:45')).toBeOnTheScreen();
  });

  it('marks the current set and shows dashes under pending ones', async () => {
    const onPress = jest.fn();
    await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted currentSetId="s2" onPress={onPress} />,
    );
    expect(screen.queryByTestId('plate-bar-we1')).toBeNull();
    await expandLoads();

    // The set of the turn is marked; the done one has its values; the sets still to do have dashes
    // (mockup 183). Each set has its name under its dumbbell.
    expect(screen.getByTestId('plate-bar-we1-item-s2')).toBeSelected();
    expect(screen.getByTestId('plate-bar-we1-item-s3')).not.toBeSelected();
    expect(column('s2').getAllByText('–')).toHaveLength(2);
    expect(column('s3').getAllByText('–')).toHaveLength(2);
    expect(column('s1').getByText('30')).toBeOnTheScreen();
    expect(column('s1').getByText('10')).toBeOnTheScreen();
    expect(column('s1').getByText('Aquec. 1')).toBeOnTheScreen();
    expect(column('s2').getByText('Trab. 1')).toBeOnTheScreen();
    expect(column('s3').getByText('Trab. 2')).toBeOnTheScreen();
    // One table: carga | reps once, on the left, with no comparison with the last time.
    expect(screen.getAllByText('carga')).toHaveLength(1);
    expect(screen.getAllByText('reps')).toHaveLength(1);

    await fireEvent.press(screen.getByText('Remada curvada com barra'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('writes the name in the accent colour only while it is the one in progress', async () => {
    const { rerender } = await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted onPress={jest.fn()} />,
    );
    expect(screen.getByText('Remada curvada com barra')).toHaveStyle({ color: colors.accent });

    await rerender(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );
    expect(screen.getByText('Remada curvada com barra')).toHaveStyle({ color: colors.text });
    await expandLoads();
    // Without a current set, no plate is marked.
    expect(screen.getByTestId('plate-bar-we1-item-s2')).not.toBeSelected();
  });

  it('shows the group tag and the set count, and where a swapped exercise came from', async () => {
    await render(
      <WorkoutExerciseBlock
        exercise={{ ...exercise, originalExerciseName: 'Leg press 45°' }}
        highlighted={false}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('Costas')).toBeOnTheScreen();
    expect(screen.getByText('trocado, era Leg press 45°.')).toBeOnTheScreen();
    // The set count sits beside the dumbbells (mockup 143, D5).
    expect(screen.getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
  });

  it('leaves the set count out when asked, and still says where a swapped exercise came from', async () => {
    const { rerender } = await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );

    expect(screen.queryByText(/séries/)).toBeNull();
    // Collapsed by default, expanding reveals the plates and table (mockup 82).
    await expandLoads();
    expect(screen.getByTestId('plate-bar-we1-item-s1')).toBeOnTheScreen();

    await rerender(
      <WorkoutExerciseBlock
        exercise={{ ...exercise, originalExerciseName: 'Leg press 45°' }}
        highlighted={false}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('trocado, era Leg press 45°.')).toBeOnTheScreen();
    expect(screen.queryByText(/séries/)).toBeNull();
  });

  it('strikes a skipped exercise through, keeps its tag and offers to undo, with no plates', async () => {
    const onPress = jest.fn();
    await render(
      <WorkoutExerciseBlock
        exercise={{ ...exercise, skipped: true }}
        highlighted={false}
        onPress={onPress}
      />,
    );

    expect(screen.getByText('Remada curvada com barra')).toHaveStyle({
      textDecorationLine: 'line-through',
    });
    expect(screen.getByText('Costas')).toBeOnTheScreen();
    expect(screen.getByText('pulado')).toBeOnTheScreen();
    expect(screen.getByText('toque para desfazer')).toBeOnTheScreen();
    expect(screen.queryByTestId('plate-bar-we1')).toBeNull();
    expect(screen.queryByText(/séries/)).toBeNull();

    await fireEvent.press(screen.getByText('pulado'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the name again, as a new text, when the skip is made or undone', async () => {
    // Android does not repaint the strike-through of a text that only had its style changed in
    // place (the name went grey but was never struck), so the name is a new text each time.
    const { rerender } = await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );
    const name = () => screen.getByText('Remada curvada com barra');
    const active = name();

    await rerender(<WorkoutExerciseBlock exercise={exercise} highlighted onPress={jest.fn()} />);
    expect(name()).toBe(active);

    await rerender(
      <WorkoutExerciseBlock
        exercise={{ ...exercise, skipped: true }}
        highlighted={false}
        onPress={jest.fn()}
      />,
    );
    const skipped = name();
    expect(skipped).not.toBe(active);
    expect(skipped).toHaveStyle({ textDecorationLine: 'line-through' });

    await rerender(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );
    expect(name()).not.toBe(skipped);
    expect(name()).not.toHaveStyle({ textDecorationLine: 'line-through' });
  });

  it('does not offer to undo a skip, nor react to a touch, where a skip cannot be undone', async () => {
    const onPress = jest.fn();
    await render(
      <WorkoutExerciseBlock
        exercise={{ ...exercise, skipped: true }}
        highlighted={false}
        undoableSkip={false}
        onPress={onPress}
      />,
    );

    expect(screen.getByText('pulado')).toBeOnTheScreen();
    expect(screen.queryByText('toque para desfazer')).toBeNull();

    await fireEvent.press(screen.getByText('pulado'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('writes the total load of a set recorded per side, and a total set as stored', async () => {
    const mixed: WorkoutExercise = {
      ...exercise,
      defaultLoadType: 'per_side',
      sets: [
        { ...set('s1', 'work', [20_000, 10]), loadType: 'per_side' },
        { ...set('s2', 'work', [62_500, 8]), loadType: 'total' },
        set('s3', 'work', null),
      ],
    };
    await render(<WorkoutExerciseBlock exercise={mixed} highlighted={false} onPress={jest.fn()} />);
    await expandLoads();

    expect(column('s1').getByText('40')).toBeOnTheScreen();
    expect(column('s1').queryByText('20')).not.toBeOnTheScreen();
    expect(column('s2').getByText('62,5')).toBeOnTheScreen();
  });

  it('shows the name in up to two lines with its group tag, below when it does not fit (mockup 217)', async () => {
    await render(
      <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
    );
    const title = screen.getByTestId('exercise-block-title-Remada curvada com barra');
    expect(within(title).getByText('Costas')).toBeOnTheScreen();
    expect(screen.getByTestId('exercise-block-title-Remada curvada com barra-name')).toHaveProp(
      'numberOfLines',
      2,
    );
  });

  describe('the whole name of a cut name (mockup 223)', () => {
    const measure = 'exercise-block-title-Remada curvada com barra-measure';
    const card = () => screen.getByTestId('workout-exercise-Remada curvada com barra');

    it('opens on a long press of the card', async () => {
      await renderWithProviders(
        <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
      );
      await measureLines(measure, 3);
      await fireEvent(card(), 'longPress');
      expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
    });

    it('still opens the exercise on a simple tap', async () => {
      const onPress = jest.fn();
      await renderWithProviders(
        <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={onPress} />,
      );
      await measureLines(measure, 3);
      await fireEvent.press(card());
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('does nothing when the name is not cut', async () => {
      await renderWithProviders(
        <WorkoutExerciseBlock exercise={exercise} highlighted={false} onPress={jest.fn()} />,
      );
      await measureLines(measure, 1);
      await fireEvent(card(), 'longPress');
      expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
    });
  });
});
