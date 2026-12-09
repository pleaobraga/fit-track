import {
  act,
  fireEvent,
  isHiddenFromAccessibility,
  screen,
  within,
} from '@testing-library/react-native';
import { createRef } from 'react';
import { View, type FlatList } from 'react-native';
import type { ReactNode } from 'react';

import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import { EditorExerciseList, type ExerciseListRow, type GroupActions } from './EditorExerciseList';
import { reorder } from '@/testing/reorder';

const noGroups = (): GroupActions => ({
  joinExercises: jest.fn(),
  separateGroup: jest.fn(),
  setGroupKind: jest.fn(),
  setGroupMembers: jest.fn(),
  moveGroup: jest.fn(),
});

// What the screen does when it is left: the effect of `useFocusEffect` runs on focus and its
// clean-up on blur or unmount. The test keeps the effect, so it can blur the screen by hand.
let mockFocusEffect: (() => (() => void) | void) | null = null;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useFocusEffect: (effect: () => (() => void) | void) => {
      mockFocusEffect = effect;
      useEffect(effect, [effect]);
    },
  };
});

// The real swipeable only opens under a finger. This one renders what the row hands it and lets
// the test play the library: say that a row opened or closed, and see which rows were closed.
type SwipeableProps = {
  children: ReactNode;
  renderRightActions: () => ReactNode;
  onSwipeableWillOpen: () => void;
  onSwipeableClose: () => void;
};
const mockSwipeables: Record<string, { props: SwipeableProps; close: jest.Mock }> = {};
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
  const Swipeable = React.forwardRef<unknown, SwipeableProps>((props, ref) => {
    const close = React.useRef(jest.fn()).current;
    React.useImperativeHandle(ref, () => ({ close, open: jest.fn(), reset: jest.fn() }), [close]);
    const child = React.Children.only(props.children) as { props: { testID: string } };
    mockSwipeables[child.props.testID.replace('exercise-row-', '')] = { props, close };
    return (
      <MockView>
        {props.children}
        {props.renderRightActions()}
      </MockView>
    );
  });
  Swipeable.displayName = 'MockSwipeable';
  return { __esModule: true, default: Swipeable };
});

beforeEach(() => {
  for (const id of Object.keys(mockSwipeables)) delete mockSwipeables[id];
  mockFocusEffect = null;
});

async function rowOpens(id: string) {
  await act(async () => mockSwipeables[id]?.props.onSwipeableWillOpen());
}

async function rowCloses(id: string) {
  await act(async () => mockSwipeables[id]?.props.onSwipeableClose());
}

function closeCalls(id: string): number {
  return mockSwipeables[id]?.close.mock.calls.length ?? 0;
}

function exercise(id: string, name: string): RoutineExerciseDraft {
  return {
    exerciseId: id,
    exerciseName: name,
    groupName: 'Peito',
    measure: 'reps',
    loadType: 'total',
    sets: [{ kind: 'work', loadGrams: 80000, reps: 10 }],
  };
}

const EXERCISES = [exercise('e1', 'Supino reto com barra'), exercise('e2', 'Voador')];

async function renderList() {
  const handlers = { onRemove: jest.fn(), onOpen: jest.fn(), onAdd: jest.fn() };
  const rendered = await renderWithProviders(
    <EditorExerciseList
      header={<View />}
      listRef={createRef<FlatList<ExerciseListRow>>()}
      title="EXERCÍCIOS DA VARIAÇÃO A1"
      exercises={EXERCISES}
      onMove={jest.fn()}
      groups={noGroups()}
      {...handlers}
    />,
  );
  return { ...handlers, ...rendered };
}

describe('EditorExerciseList', () => {
  it('gives every exercise the accessible action "Tirar da ficha" that takes it out of the variation', async () => {
    const { onRemove } = await renderList();

    const row = screen.getByRole('button', { name: /^Voador/ });
    expect(row.props.accessibilityActions).toEqual([{ name: 'remove', label: 'Tirar da ficha' }]);

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it('ignores an accessible action it does not know', async () => {
    const { onRemove } = await renderList();

    await fireEvent(screen.getByRole('button', { name: /^Voador/ }), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });

    expect(onRemove).not.toHaveBeenCalled();
  });

  it('keeps a strong red "Tirar" area behind each row, in white, that takes the exercise out when tapped', async () => {
    const { onRemove } = await renderList();
    await rowOpens('e2');

    // Both rows have the area (the swipe uncovers it); only the open one is reachable.
    const texts = screen.getAllByText('Tirar', { includeHiddenElements: true });
    expect(texts).toHaveLength(2);
    const area = screen.getByRole('button', { name: 'Tirar' });
    expect(area).toHaveStyle({ backgroundColor: colors.dangerStrong, width: 84 });
    expect(area).not.toHaveStyle({ backgroundColor: colors.danger });
    for (const text of texts) expect(text).toHaveStyle({ color: colors.onDangerStrong });
    const icons = screen.getAllByTestId('remove-icon', { includeHiddenElements: true });
    expect(icons).toHaveLength(2);
    for (const icon of icons) expect(icon).toHaveProp('stroke', colors.onDangerStrong);

    await fireEvent.press(area);

    expect(onRemove).toHaveBeenCalledWith(1);
  });

  describe('the red area and a screen reader', () => {
    it('is hidden from it while its row is closed, so only the action "Tirar da ficha" removes', async () => {
      await renderList();

      expect(screen.queryByRole('button', { name: 'Tirar' })).not.toBeOnTheScreen();
      expect(screen.getAllByText('Tirar', { includeHiddenElements: true })).toHaveLength(2);
      expect(screen.getByRole('button', { name: /^Voador/ }).props.accessibilityActions).toEqual([
        { name: 'remove', label: 'Tirar da ficha' },
      ]);
    });

    it('carries no label and no role while its row is closed, even for a tool that lists hidden views', async () => {
      await renderList();

      // Nothing in the tree is named "Tirar" (a label shows as `content-desc` in a uiautomator
      // dump that lists the views Android does not consider important).
      expect(screen.queryAllByLabelText('Tirar', { includeHiddenElements: true })).toHaveLength(0);
      expect(
        screen.queryAllByRole('button', { name: 'Tirar', includeHiddenElements: true }),
      ).toHaveLength(0);
      for (const text of screen.getAllByText('Tirar', { includeHiddenElements: true })) {
        expect(isHiddenFromAccessibility(text)).toBe(true);
      }

      await rowOpens('e2');
      expect(screen.getAllByLabelText('Tirar', { includeHiddenElements: true })).toHaveLength(1);

      await rowCloses('e2');
      expect(screen.queryAllByLabelText('Tirar', { includeHiddenElements: true })).toHaveLength(0);
    });

    it('is reachable only on the row that is open, and hidden again once it closes', async () => {
      await renderList();

      await rowOpens('e2');
      expect(screen.getAllByRole('button', { name: 'Tirar' })).toHaveLength(1);

      await rowCloses('e2');
      expect(screen.queryByRole('button', { name: 'Tirar' })).not.toBeOnTheScreen();
    });
  });

  describe('a row swiped open', () => {
    it('closes when another row is tapped, before that one opens', async () => {
      const { onOpen } = await renderList();
      await rowOpens('e1');
      let closedBeforeOpening = -1;
      onOpen.mockImplementation(() => {
        closedBeforeOpening = closeCalls('e1');
      });

      await fireEvent.press(screen.getByRole('button', { name: /^Voador/ }));

      expect(onOpen).toHaveBeenCalledWith(1);
      expect(closedBeforeOpening).toBe(1);
    });

    it('closes when "Adicionar exercício" is tapped', async () => {
      const { onAdd } = await renderList();
      await rowOpens('e1');

      await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));

      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(closeCalls('e1')).toBe(1);
    });

    it('closes when a drag starts on the handle of any row', async () => {
      await renderList();
      await rowOpens('e1');

      await fireEvent(screen.getByRole('button', { name: 'Arrastar Voador' }), 'longPress');

      expect(closeCalls('e1')).toBe(1);
    });

    it('closes when the list starts to scroll', async () => {
      await renderList();
      await rowOpens('e1');

      await fireEvent(screen.getByTestId('exercise-list'), 'scrollBeginDrag');

      expect(closeCalls('e1')).toBe(1);
    });

    it('closes when the screen is left', async () => {
      await renderList();
      await rowOpens('e1');

      // The screen blurs, as when a row opens its planned sets.
      await act(async () => mockFocusEffect?.()?.());

      expect(closeCalls('e1')).toBe(1);
    });

    it('closes when the list goes away', async () => {
      const { unmount } = await renderList();
      await rowOpens('e1');

      await unmount();

      expect(closeCalls('e1')).toBe(1);
    });

    it('is not closed again once it closed by itself', async () => {
      const { onAdd } = await renderList();
      await rowOpens('e1');
      await rowCloses('e1');

      await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));

      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(closeCalls('e1')).toBe(0);
    });

    it('closes the one that was open when another opens', async () => {
      await renderList();
      await rowOpens('e1');

      await rowOpens('e2');

      expect(closeCalls('e1')).toBe(1);
      expect(closeCalls('e2')).toBe(0);
    });

    it('is forgotten once it is taken out with "Tirar", so nothing closes a row that is gone', async () => {
      await renderList();
      await rowOpens('e1');
      await fireEvent.press(screen.getByRole('button', { name: 'Tirar' }));

      await rowOpens('e2');
      await fireEvent(screen.getByTestId('exercise-list'), 'scrollBeginDrag');

      expect(closeCalls('e1')).toBe(0);
      expect(closeCalls('e2')).toBe(1);
    });

    it('is forgotten once it is taken out with the accessible action too', async () => {
      await renderList();
      await rowOpens('e1');
      await fireEvent(screen.getByRole('button', { name: /^Supino/ }), 'accessibilityAction', {
        nativeEvent: { actionName: 'remove' },
      });

      await rowOpens('e2');

      expect(closeCalls('e1')).toBe(0);
    });
  });

  describe('the label and the add buttons (mockup 152 · Option 2)', () => {
    it('labels the list with the title and a "+ Adicionar" shortcut beside it', async () => {
      const { onAdd } = await renderList();

      expect(screen.getByText('EXERCÍCIOS DA VARIAÇÃO A1')).toBeOnTheScreen();
      const shortcut = screen.getByRole('button', { name: 'Adicionar' });
      expect(
        within(shortcut).getByTestId('list-add-plus', { includeHiddenElements: true }),
      ).toBeOnTheScreen();

      await fireEvent.press(shortcut);

      expect(onAdd).toHaveBeenCalledTimes(1);
    });

    it('keeps "Adicionar exercício" fixed below the list, not inside it', async () => {
      await renderList();

      const fixed = screen.getByTestId('exercise-add-footer');
      expect(within(fixed).getByRole('button', { name: 'Adicionar exercício' })).toBeOnTheScreen();
      expect(
        within(screen.getByTestId('exercise-list')).queryByRole('button', {
          name: 'Adicionar exercício',
        }),
      ).not.toBeOnTheScreen();
    });

    it('closes a row swiped open when the shortcut is tapped', async () => {
      await renderList();
      await rowOpens('e1');

      await fireEvent.press(screen.getByRole('button', { name: 'Adicionar' }));

      expect(closeCalls('e1')).toBe(1);
    });
  });

  it('still has the drag handle of each row', async () => {
    await renderList();

    expect(
      screen.getByRole('button', { name: 'Arrastar Supino reto com barra' }),
    ).toBeOnTheScreen();
  });
});
