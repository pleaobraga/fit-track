import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ReorderableList from 'react-native-reorderable-list';

import { colors } from '@/theme/tokens';

import { ReviewExerciseRow } from './ReviewExerciseRow';

const hidden = { includeHiddenElements: true };

type Props = Parameters<typeof ReviewExerciseRow>[0];

const base: Props['exercise'] = {
  exerciseName: 'Leg press 45°',
  groupName: 'Quadríceps',
  sets: [{ kind: 'warmup' }, { kind: 'work' }, { kind: 'work' }],
};

/** The row only works inside a reorderable list, so it is rendered as that list's only item. */
async function renderRow(props: Partial<Props> = {}) {
  return render(
    <GestureHandlerRootView>
      <ReorderableList
        data={[base]}
        keyExtractor={(item) => item.exerciseName}
        onReorder={() => undefined}
        renderItem={({ item }) => <ReviewExerciseRow exercise={item} {...props} />}
      />
    </GestureHandlerRootView>,
  );
}

describe('ReviewExerciseRow', () => {
  it('shows the handle, the name, the group and the set summary', async () => {
    await renderRow();

    expect(screen.getByRole('button', { name: 'Arrastar Leg press 45°' })).toBeOnTheScreen();
    expect(screen.getByText('Leg press 45°')).toBeOnTheScreen();
    expect(screen.getByText('Quadríceps')).toBeOnTheScreen();
    expect(screen.getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
  });

  it('has no swap or remove button without the callbacks', async () => {
    await renderRow();

    expect(screen.queryByRole('button', { name: /^Trocar/ })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Tirar/ })).not.toBeOnTheScreen();
  });

  it('calls swap and remove, and says "deste treino" only when launching', async () => {
    const onSwap = jest.fn();
    const onRemove = jest.fn();
    const view = await renderRow({ onSwap, onRemove });

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar Leg press 45°' }));
    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    );
    expect(onSwap).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);

    await view.unmount();
    await renderRow({ onSwap, onRemove, launching: true });
    expect(
      screen.getByRole('button', { name: 'Tirar Leg press 45° deste treino' }),
    ).toBeOnTheScreen();
  });

  it('paints the name in the accent colour when highlighted', async () => {
    await renderRow({ highlighted: true });

    expect(StyleSheet.flatten(screen.getByText('Leg press 45°').props.style).color).toBe(
      colors.accent,
    );
  });

  it('says "pulado" before the set summary when skipped', async () => {
    await renderRow({ skipped: true });

    expect(screen.getByText('pulado')).toBeOnTheScreen();
    expect(screen.getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
  });

  it('does not say "pulado" otherwise', async () => {
    await renderRow();

    expect(screen.queryByText('pulado')).not.toBeOnTheScreen();
  });

  it('draws the done sets filled', async () => {
    await renderRow({
      exercise: { ...base, sets: [{ kind: 'work', done: true }, { kind: 'work' }] },
    });

    const [done, pending] = screen.getAllByTestId('mini-plate', hidden);
    const painted = (plate: typeof done) =>
      plate?.queryAll(
        (node) => StyleSheet.flatten(node.props.style)?.backgroundColor === colors.workSet,
        { includeSelf: true },
      ).length;
    expect(painted(done)).toBe(5);
    expect(painted(pending)).toBe(1);
  });
});
