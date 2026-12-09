import { render, screen } from '@testing-library/react-native';

import { applyParts, toggleWay } from '@/domain/techniques/ops';
import { colors } from '@/theme/tokens';

import { MiniPlates } from './MiniPlates';
import { SetsLine, techniqueMarks } from './SetsLine';

const numbers = { plannedLoadGrams: 20_000, plannedReps: 10, loadGrams: null, reps: null };
const hidden = { includeHiddenElements: true };

describe('MiniPlates marks', () => {
  it('adds nothing under a row with no technique', async () => {
    await render(<MiniPlates kinds={['warmup', 'work']} marked={[false, false]} />);
    expect(screen.queryAllByTestId('mini-plate-mark', hidden)).toHaveLength(0);
  });

  it('draws a dash in the kind colour under each set with a technique', async () => {
    await render(<MiniPlates kinds={['warmup', 'work', 'work']} marked={[false, false, true]} />);
    const marks = screen.getAllByTestId('mini-plate-mark', hidden);
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveStyle({ backgroundColor: colors.workSet, width: 11, height: 2.5 });
  });
});

describe('SetsLine', () => {
  it('writes the count alone for plain sets', async () => {
    await render(<SetsLine sets={[{ kind: 'warmup' }, { kind: 'work' }]} />);
    expect(screen.getByText('1 aquec. + 1 trab.')).toBeOnTheScreen();
  });

  it('writes the parts techniques after the count, each once, in the work colour', async () => {
    const rest = applyParts(null, 'rest_pause', numbers);
    const drop = applyParts(null, 'drop_set', numbers);
    await render(
      <SetsLine
        sets={[
          { kind: 'work', technique: rest },
          { kind: 'work', technique: drop },
          { kind: 'work', technique: rest },
        ]}
      />,
    );
    expect(screen.getByText(' · rest-pause, drop set')).toHaveStyle({ color: colors.workSet });
  });

  it('writes the ways when no set has parts', async () => {
    await render(<SetsLine sets={[{ kind: 'work', technique: toggleWay(null, 'peak') }]} />);
    expect(screen.getByText(' · pico de contração')).toBeOnTheScreen();
  });

  it('marks the sets with a technique', () => {
    expect(
      techniqueMarks([{ technique: null }, {}, { technique: toggleWay(null, 'peak') }]),
    ).toEqual([false, false, true]);
  });
});
