import { fireEvent, render, screen } from '@testing-library/react-native';

import { applyParts, toggleWay } from '@/domain/techniques/ops';
import type { Technique } from '@/domain/techniques/types';
import { colors } from '@/theme/tokens';

import { MiniPlates } from './MiniPlates';
import { SetsLine, techniqueMarks } from './SetsLine';

const numbers = { plannedLoadGrams: 20_000, plannedReps: 10, loadGrams: null, reps: null };
const hidden = { includeHiddenElements: true };
const layout = (width: number, x = 0) => ({
  nativeEvent: { layout: { width, height: 16, x, y: 0 } },
});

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
    // Before the row is measured, the shortest form (mockup 255 · Tela 2).
    expect(screen.getByText(' · rest-pause e mais 1')).toHaveStyle({ color: colors.workSet });
    await fireEvent(screen.getByTestId('sets-line'), 'layout', layout(300));
    for (const [index, width] of [190, 150].entries())
      await fireEvent(
        screen.getByTestId(`sets-line-measure-${index}`, hidden),
        'layout',
        layout(width),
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

const technique: Technique = {
  parts: null,
  extras: [{ kind: 'partials', plannedAmount: null, amount: null }],
  ways: [
    { kind: 'peak', seconds: 2 },
    { kind: 'pause', seconds: 1 },
  ],
};
const sets = [
  { kind: 'work' as const, technique },
  { kind: 'work' as const, technique: null },
];

describe('SetsLine (mockup 255 · Tela 2)', () => {
  it('shows the names that fit and "e mais N"', async () => {
    await render(<SetsLine sets={sets} />);
    await fireEvent(screen.getByTestId('sets-line'), 'layout', layout(150));
    for (const [index, width] of [320, 230, 140].entries())
      await fireEvent(
        screen.getByTestId(`sets-line-measure-${index}`, hidden),
        'layout',
        layout(width),
      );
    expect(screen.getByText('2 trab. · parciais e mais 2')).toBeOnTheScreen();
  });

  it('shows every name when they fit', async () => {
    await render(<SetsLine sets={sets} />);
    await fireEvent(screen.getByTestId('sets-line'), 'layout', layout(330));
    for (const [index, width] of [320, 230, 140].entries())
      await fireEvent(
        screen.getByTestId(`sets-line-measure-${index}`, hidden),
        'layout',
        layout(width),
      );
    expect(
      screen.getByText('2 trab. · parciais, pico de contração, pausa na repetição'),
    ).toBeOnTheScreen();
  });

  it('is the count alone with no technique', async () => {
    await render(<SetsLine sets={[{ kind: 'work', technique: null }]} />);
    expect(screen.getByText('1 trab.')).toBeOnTheScreen();
    expect(screen.queryByTestId('sets-line')).not.toBeOnTheScreen();
  });

  it('drops below the dumbbells when not even the shortest form fits beside them', async () => {
    await render(<SetsLine sets={sets} />);
    await fireEvent(screen.getByTestId('sets-line'), 'layout', layout(100, 150));
    for (const [index, width] of [320, 230, 140].entries())
      await fireEvent(
        screen.getByTestId(`sets-line-measure-${index}`, hidden),
        'layout',
        layout(width),
      );
    // A line of its own, as wide as the row, under the dumbbells (mockup 255 · Tela 2).
    expect(screen.getByTestId('sets-line')).toHaveStyle({ width: 250 });
    await fireEvent(screen.getByTestId('sets-line'), 'layout', layout(250));
    expect(screen.getByText('2 trab. · parciais, pico de contração e mais 1')).toBeOnTheScreen();
    expect(screen.getByTestId('sets-line')).toHaveStyle({ width: 250 });
  });
});
