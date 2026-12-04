import { render, screen } from '@testing-library/react-native';

import { describeSetCount } from '@/domain/workouts/progress';
import { colors } from '@/theme/tokens';

import { SetCountText } from './SetCountText';

const warmup = { kind: 'warmup' } as const;
const work = { kind: 'work' } as const;

describe('SetCountText', () => {
  it('writes the count exactly as describeSetCount gives it, in the plural', async () => {
    const sets = [warmup, work, work, work];
    await render(<SetCountText sets={sets} variant="label" />);

    expect(describeSetCount(sets)).toBe('4 séries: 1 aquec. + 3 trab.');
    expect(screen.getByText('4 séries: 1 aquec. + 3 trab.')).toBeOnTheScreen();
  });

  it('writes the singular for one set', async () => {
    await render(<SetCountText sets={[work]} variant="caption" />);

    expect(screen.getByText('1 série: 1 trab.')).toBeOnTheScreen();
  });

  it('colours each count by its kind: warm-up in warmupSet, work in workSet', async () => {
    await render(<SetCountText sets={[warmup, work, work]} variant="label" />);

    expect(screen.getByText('1 aquec.')).toHaveStyle({ color: colors.warmupSet });
    expect(screen.getByText(/2 trab\.$/)).toHaveStyle({ color: colors.workSet });
    expect(screen.getByText(/^3 séries: /)).toHaveStyle({ color: colors.textSecondary });
  });

  it('keeps one kind alone in its own colour', async () => {
    await render(<SetCountText sets={[warmup]} variant="label" />);

    expect(screen.getByText('1 aquec.')).toHaveStyle({ color: colors.warmupSet });
    expect(screen.queryByText(/trab\./)).toBeNull();
  });

  it('puts the optional prefix before the count, in the same line', async () => {
    await render(
      <SetCountText sets={[warmup, work]} variant="caption" prefix="trocado, era Leg press. " />,
    );

    expect(
      screen.getByText('trocado, era Leg press. 2 séries: 1 aquec. + 1 trab.'),
    ).toBeOnTheScreen();
  });
});
