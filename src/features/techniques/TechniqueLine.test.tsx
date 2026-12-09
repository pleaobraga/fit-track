import { fireEvent, screen } from '@testing-library/react-native';

import { applyParts } from '@/domain/techniques/ops';
import type { Technique, Way } from '@/domain/techniques/types';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { TechniqueLine } from './TechniqueLine';

const layout = (width: number) => ({ nativeEvent: { layout: { width, height: 16, x: 0, y: 0 } } });
const hidden = { includeHiddenElements: true };

const ways: Way[] = [
  { kind: 'tempo', tempo: [10, 10, 10, 10] },
  { kind: 'peak', seconds: 2 },
  { kind: 'slow_negative', seconds: 4 },
  { kind: 'pause', seconds: 1 },
  { kind: 'super_slow', tempo: [10, 0, 10, 0] },
];
const withParts = (list: Way[]): Technique => ({
  ...applyParts(null, 'drop_set', {
    plannedLoadGrams: 40000,
    plannedReps: 10,
    loadGrams: null,
    reps: null,
  }),
  ways: list,
});

describe('TechniqueLine: the ways (mockup 254 · opção 1)', () => {
  it('shows the ways that fit and "+N" for the others', async () => {
    await renderWithProviders(
      <TechniqueLine technique={withParts(ways)} pauseSeconds={0} onPressWays={jest.fn()} />,
    );
    await fireEvent(screen.getByTestId('technique-ways'), 'layout', layout(140));
    for (const [index, width] of [400, 330, 260, 200, 130].entries())
      await fireEvent(
        screen.getByTestId(`technique-ways-measure-${index}`, hidden),
        'layout',
        layout(width),
      );
    expect(screen.getByText('cadência 10-10-10-10 +4')).toBeOnTheScreen();
    expect(screen.queryByText(/pico de contração/)).not.toBeOnTheScreen();
  });

  it('opens the "Execução" tab on a tap, with the whole text for a screen reader', async () => {
    const onPressWays = jest.fn();
    await renderWithProviders(
      <TechniqueLine technique={withParts(ways)} pauseSeconds={0} onPressWays={onPressWays} />,
    );
    const button = screen.getByRole('button', { name: /^Execução: cadência 10-10-10-10 · / });
    expect(button.props.accessibilityLabel).toContain('super lenta');
    await fireEvent.press(button);
    expect(onPressWays).toHaveBeenCalledTimes(1);
  });
});
