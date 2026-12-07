import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { LoadsTable } from './LoadsTable';
import type { PlateBarItem } from './PlateBar';

function item(
  key: string,
  kind: 'warmup' | 'work',
  values: { loadGrams: number; reps: number } | null,
  extra: Partial<PlateBarItem> = {},
): PlateBarItem {
  return {
    key,
    kind,
    state: values ? 'done' : 'pending',
    current: false,
    measure: 'reps',
    today: values ? { loadGrams: values.loadGrams, reps: values.reps, seconds: null } : null,
    ...extra,
  };
}

const column = (key: string) => within(screen.getByTestId(`t-item-${key}`));

/** The width the table is given on the screen. */
async function layOut(width: number) {
  await fireEvent(screen.getByTestId('t-viewport'), 'layout', {
    nativeEvent: { layout: { width, height: 90, x: 0, y: 0 } },
  });
}

describe('LoadsTable (mockups 182 · C and 183)', () => {
  it('puts each set in a column: the dumbbell, its name under it, then its load and reps', async () => {
    await render(
      <LoadsTable
        testID="t"
        items={[
          item('a', 'warmup', { loadGrams: 13000, reps: 12 }),
          item('b', 'work', { loadGrams: 26000, reps: 11 }),
        ]}
      />,
    );

    expect(screen.getByText('carga')).toBeOnTheScreen();
    expect(screen.getByText('reps')).toBeOnTheScreen();
    expect(column('a').getByTestId('t-item-a-plate')).toBeOnTheScreen();
    expect(column('a').getByText('aquec. 1')).toHaveStyle({ color: colors.warmupSet });
    expect(column('a').getByText('13')).toBeOnTheScreen();
    expect(column('a').getByText('12')).toBeOnTheScreen();
    expect(column('b').getByText('trab. 1')).toHaveStyle({ color: colors.workSet });
    expect(column('b').getByText('26')).toBeOnTheScreen();
    expect(column('b').getByText('11')).toBeOnTheScreen();
  });

  it('shows dashes for a set still to do', async () => {
    await render(<LoadsTable testID="t" items={[item('a', 'work', null)]} />);
    expect(column('a').getAllByText('–')).toHaveLength(2);
  });

  it('says "tempo" when every set is timed', async () => {
    await render(
      <LoadsTable
        testID="t"
        items={[
          {
            ...item('a', 'work', null),
            state: 'done',
            measure: 'time',
            today: { loadGrams: null, reps: null, seconds: 50 },
          },
        ]}
      />,
    );
    expect(screen.getByText('tempo')).toBeOnTheScreen();
    expect(column('a').getByText('0:50')).toBeOnTheScreen();
  });

  it('marks the set of the turn as selected', async () => {
    await render(
      <LoadsTable
        testID="t"
        items={[item('a', 'work', null, { current: true }), item('b', 'work', null)]}
      />,
    );
    expect(screen.getByTestId('t-item-a')).toBeSelected();
    expect(screen.getByTestId('t-item-b')).not.toBeSelected();
  });

  it('fits five sets in the width of the summary card (mockup 183)', async () => {
    await render(
      <LoadsTable
        testID="t"
        items={['a', 'b', 'c', 'd', 'e'].map((key) => item(key, 'work', null))}
      />,
    );
    await layOut(246);
    expect(screen.getByTestId('t-scroll')).toHaveProp('scrollEnabled', false);
  });

  it('shares the width between the sets when they fit, without scrolling', async () => {
    await render(
      <LoadsTable
        testID="t"
        items={['a', 'b', 'c'].map((key) => item(key, 'work', { loadGrams: 20000, reps: 10 }))}
      />,
    );
    await layOut(240);

    expect(screen.getByTestId('t-item-a')).toHaveStyle({ width: 80 });
    expect(screen.getByTestId('t-scroll')).toHaveProp('scrollEnabled', false);
    expect(screen.queryByTestId('t-edge-right')).not.toBeOnTheScreen();
  });

  it('scrolls sideways when they do not fit, saying how many sets are beyond each edge', async () => {
    const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    await render(
      <LoadsTable
        testID="t"
        items={keys.map((key) => item(key, 'work', { loadGrams: 20000, reps: 10 }))}
      />,
    );
    await layOut(250);

    expect(screen.getByTestId('t-item-a')).toHaveStyle({ width: 48 });
    expect(screen.getByTestId('t-scroll')).toHaveProp('scrollEnabled', true);
    expect(screen.getByTestId('t-scroll')).toHaveProp('showsHorizontalScrollIndicator', false);
    expect(within(screen.getByTestId('t-edge-right')).getByText('2 ›')).toBeOnTheScreen();
    expect(screen.queryByTestId('t-edge-left')).not.toBeOnTheScreen();

    await fireEvent.scroll(screen.getByTestId('t-scroll'), {
      nativeEvent: { contentOffset: { x: 144, y: 0 } },
    });

    expect(within(screen.getByTestId('t-edge-left')).getByText('‹ 3')).toBeOnTheScreen();
    expect(screen.queryByTestId('t-edge-right')).not.toBeOnTheScreen();
  });
});
