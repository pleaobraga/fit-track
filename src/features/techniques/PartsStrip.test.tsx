import { fireEvent, render, screen } from '@testing-library/react-native';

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
