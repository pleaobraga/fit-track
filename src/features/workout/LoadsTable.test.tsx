import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { columnsOf, LoadsTable } from './LoadsTable';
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
    expect(column('a').getByText('Aquec. 1')).toHaveStyle({ color: colors.warmupSet });
    expect(column('a').getByText('13')).toBeOnTheScreen();
    expect(column('a').getByText('12')).toBeOnTheScreen();
    expect(column('b').getByText('Trab. 1')).toHaveStyle({ color: colors.workSet });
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

describe('LoadsTable with a technique (mockup 233 · opção 1)', () => {
  const part = (loadGrams: number, reps: number | null) => ({
    plannedLoadGrams: loadGrams,
    plannedReps: reps,
    loadGrams,
    reps,
    completedAt: reps === null ? null : 1,
    note: null,
  });
  const dropWithPartials: PlateBarItem = item(
    'd',
    'work',
    { loadGrams: 47600, reps: 19 },
    {
      technique: {
        parts: {
          kind: 'drop_set',
          pauseSeconds: null,
          items: [part(47600, 8), part(37600, 6), part(27600, 5)],
        },
        extras: [{ kind: 'partials', plannedAmount: null, amount: 2 }],
        ways: [],
      },
    },
  );

  it('gives a three-part drop set with partials four columns under one dumbbell', () => {
    expect(columnsOf(dropWithPartials)).toHaveLength(4);
    expect(columnsOf(item('p', 'work', { loadGrams: 47600, reps: 8 }))).toHaveLength(1);
  });

  it('writes each part, the extra and the technique beside the name', async () => {
    await render(
      <LoadsTable
        testID="t"
        items={[item('a', 'warmup', { loadGrams: 13000, reps: 12 }), dropWithPartials]}
      />,
    );
    await layOut(300);
    const set = column('d');
    expect(set.getByText('Trab. 1 · drop set')).toBeOnTheScreen();
    expect(set.getAllByTestId('t-item-d-plate')).toHaveLength(1);
    for (const text of ['47,6', '37,6', '27,6', '8', '6', '5']) {
      expect(set.getByText(text)).toBeOnTheScreen();
    }
    expect(set.getByText('parc.')).toHaveStyle({ color: colors.workSet });
    expect(set.getByText('+2')).toHaveStyle({ color: colors.workSet });
    // five narrow columns in 300 dp: 60 each, the drop set four of them
    expect(screen.getByTestId('t-item-d')).toHaveStyle({ width: 240 });
  });

  it('writes a dash for a part not done yet, and "15 s" for an isometric hold', async () => {
    await render(
      <LoadsTable
        testID="t"
        items={[
          item(
            'r',
            'work',
            { loadGrams: 60000, reps: 10 },
            {
              technique: {
                parts: {
                  kind: 'rest_pause',
                  pauseSeconds: null,
                  items: [part(60000, 10), part(60000, null)],
                },
                extras: [{ kind: 'isometric', plannedAmount: null, amount: 15 }],
                ways: [],
              },
            },
          ),
        ]}
      />,
    );
    expect(screen.getByTestId('t-item-r-cell-0-1')).toHaveTextContent('–');
    expect(screen.getByText('15 s')).toBeOnTheScreen();
    expect(screen.getByText('Trab. 1 · rest-pause')).toBeOnTheScreen();
  });
});

describe('LoadsTable: the head follows the scroll (mockup 246 · Tela 2)', () => {
  const part = (reps: number) => ({
    plannedLoadGrams: 40000,
    plannedReps: reps,
    loadGrams: 40000,
    reps,
    completedAt: 1,
    note: null,
  });
  // A drop set of 8 parts with partials and forced reps: 10 columns, 480 dp at 48 each.
  const wide = item(
    'b',
    'work',
    { loadGrams: 40000, reps: 40 },
    {
      technique: {
        parts: {
          kind: 'drop_set',
          pauseSeconds: null,
          items: Array.from({ length: 8 }, () => part(5)),
        },
        extras: [
          { kind: 'partials', plannedAmount: null, amount: 2 },
          { kind: 'forced', plannedAmount: null, amount: 2 },
        ],
        ways: [],
      },
    },
  );
  const items = [
    item('a', 'work', { loadGrams: 40000, reps: 10 }),
    wide,
    ...['c', 'd', 'e'].map((key) => item(key, 'work', { loadGrams: 40000, reps: 10 })),
  ];

  it('centres the head of a wide set in the stretch in view', async () => {
    await render(<LoadsTable testID="t" items={items} />);
    await layOut(250);
    await fireEvent(screen.getByTestId('t-item-b-head-content'), 'layout', {
      nativeEvent: { layout: { width: 40, height: 40, x: 0, y: 0 } },
    });
    await fireEvent.scroll(screen.getByTestId('t-scroll'), {
      nativeEvent: { contentOffset: { x: 100, y: 0 } },
    });
    // The set spans 48..528; in view 100..350, centre 225: 225 - 48 - 20.
    expect(screen.getByTestId('t-item-b-head')).toHaveStyle({ left: 157 });
  });

  it('counts at the edges only the sets whose head is out of view', async () => {
    await render(<LoadsTable testID="t" items={items} />);
    await layOut(250);
    await fireEvent.scroll(screen.getByTestId('t-scroll'), {
      nativeEvent: { contentOffset: { x: 100, y: 0 } },
    });
    expect(within(screen.getByTestId('t-edge-left')).getByText('‹ 1')).toBeOnTheScreen();
    expect(within(screen.getByTestId('t-edge-right')).getByText('3 ›')).toBeOnTheScreen();
  });
});
