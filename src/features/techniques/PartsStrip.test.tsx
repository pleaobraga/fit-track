import { fireEvent, render, screen } from '@testing-library/react-native';

import { layoutEvent, scrollToOf } from '@/testing/scrollViewProbe';
import { colors } from '@/theme/tokens';

import { PartsStrip } from './PartsStrip';
import { TechniqueLine } from './TechniqueLine';

const chips = [
  { label: '1ª parte', state: 'done' as const, text: '9' },
  { label: '2ª parte', state: 'current' as const, text: '4' },
  { label: '3ª parte', state: 'pending' as const, text: '3' },
];

describe('PartsStrip', () => {
  it('draws done, current and pending parts with no check in any', async () => {
    await render(<PartsStrip chips={chips} extras={[]} />);
    expect(screen.getByTestId('part-chip-0')).toHaveStyle({
      backgroundColor: colors.workSetTile,
    });
    expect(screen.getByTestId('part-chip-1')).toHaveStyle({ borderColor: colors.workSet });
    expect(screen.getByTestId('part-chip-2')).toHaveStyle({ backgroundColor: colors.surface0 });
    expect(screen.getByText('3')).toHaveStyle({ color: colors.textMuted });
    expect(screen.queryByText('✓')).not.toBeOnTheScreen();
    // no icon in a part chip: the only drawing of the strip is the "+"
    expect(JSON.stringify(screen.getByTestId('part-chip-0'))).not.toContain('RNSVG');
  });

  it('shows an extra with its amount and passes the taps on', async () => {
    const onPressPart = jest.fn();
    const onPressExtra = jest.fn();
    const onPressAdd = jest.fn();
    await render(
      <PartsStrip
        chips={chips}
        extras={[{ kind: 'partials', plannedAmount: 2, amount: null }]}
        onPressPart={onPressPart}
        onPressExtra={onPressExtra}
        onPressAdd={onPressAdd}
      />,
    );
    expect(screen.getByText('parciais')).toBeOnTheScreen();
    expect(screen.getByText('+2')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('part-chip-0'));
    await fireEvent.press(screen.getByTestId('extra-chip-partials'));
    await fireEvent.press(screen.getByTestId('parts-add'));
    expect(onPressPart).toHaveBeenCalledWith(0);
    expect(onPressExtra).toHaveBeenCalledWith('partials');
    expect(onPressAdd).toHaveBeenCalled();
  });
});

describe('PartsStrip when the parts do not fit (mockup 241 · Tela 2)', () => {
  const four = [
    { label: '1ª parte', state: 'done' as const, text: '67,5 × 8' },
    { label: '2ª parte', state: 'done' as const, text: '225 × 3' },
    { label: '3ª parte', state: 'done' as const, text: '255 × 4' },
    { label: '4ª parte', state: 'current' as const, text: '3 × 9' },
  ];
  // Four chips of 84 dp, 6 apart, then the "+" of 40, in a strip of 292 dp.
  async function measure() {
    await fireEvent(screen.getByTestId('parts-strip'), 'layout', layoutEvent(0, 292));
    await fireEvent(screen.getByTestId('parts-strip-scroll'), 'contentSizeChange', 400, 48);
    for (const [index, x] of [0, 90, 180, 270].entries()) {
      await fireEvent(screen.getByTestId(`part-chip-${index}`), 'layout', layoutEvent(x, 84));
    }
    await fireEvent(screen.getByTestId('parts-add'), 'layout', layoutEvent(360, 40));
  }

  it('keeps each number whole and scrolls, with the marks of the dumbbell bar', async () => {
    await render(<PartsStrip chips={four} extras={[]} />);
    expect(screen.getByText('67,5 × 8')).not.toHaveProp('ellipsizeMode', 'tail');
    expect(screen.getByTestId('part-chip-0')).toHaveStyle({ flexGrow: 1, minWidth: 56 });
    await measure();
    // The part on the card comes into view.
    expect(scrollToOf('parts-strip-scroll')).toHaveBeenLastCalledWith({ x: 108, animated: true });
    await fireEvent.scroll(screen.getByTestId('parts-strip-scroll'), {
      nativeEvent: { contentOffset: { x: 0, y: 0 } },
    });
    expect(screen.getByText('2 ›')).toBeOnTheScreen();
    expect(screen.queryByTestId('parts-strip-edge-left')).not.toBeOnTheScreen();
  });

  it('brings the next hidden chip in when a mark is tapped', async () => {
    await render(<PartsStrip chips={four} extras={[]} />);
    await measure();
    await fireEvent.scroll(screen.getByTestId('parts-strip-scroll'), {
      nativeEvent: { contentOffset: { x: 108, y: 0 } },
    });
    expect(screen.getByText('‹ 2')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Partes anteriores' }));
    expect(scrollToOf('parts-strip-scroll')).toHaveBeenLastCalledWith({ x: 62, animated: true });
  });
});

describe('TechniqueLine', () => {
  const parts = (kind: 'rest_pause' | 'drop_set') => ({
    parts: { kind, pauseSeconds: null, items: [] },
    extras: [],
    ways: [{ kind: 'peak' as const, seconds: 2 }],
  });

  it('says the name, the ways and the pause', async () => {
    await render(<TechniqueLine technique={parts('rest_pause')} pauseSeconds={15} />);
    expect(screen.getByText('Rest-pause')).toBeOnTheScreen();
    expect(screen.getByText('pico de contração 2 s')).toBeOnTheScreen();
    expect(screen.getByText('15 s')).toBeOnTheScreen();
  });

  it('says "sem pausa" for a drop set', async () => {
    await render(<TechniqueLine technique={parts('drop_set')} pauseSeconds={0} />);
    expect(screen.getByText('sem pausa')).toBeOnTheScreen();
  });

  it('draws nothing for extras alone', async () => {
    await render(
      <TechniqueLine
        technique={{
          parts: null,
          extras: [{ kind: 'partials', plannedAmount: null, amount: null }],
          ways: [],
        }}
        pauseSeconds={0}
      />,
    );
    expect(screen.queryByTestId('technique-line')).not.toBeOnTheScreen();
  });
});

describe('PartsStrip: the isometric hold (mockup 253 · opção 1)', () => {
  it('writes "+120 s" and says the seconds', async () => {
    await render(
      <PartsStrip
        chips={[]}
        extras={[
          { kind: 'isometric', plannedAmount: null, amount: 120 },
          { kind: 'partials', plannedAmount: null, amount: 2 },
        ]}
      />,
    );
    expect(screen.getByText('+120 s')).toBeOnTheScreen();
    expect(screen.getByText('+2')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Isometria no fim, 120 segundos' }),
    ).toBeOnTheScreen();
  });
});
