import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { AnalysisExerciseItem } from '@/db/repositories/analysisQueries';
import { layoutEvent } from '@/testing/scrollViewProbe';
import { colors } from '@/theme/tokens';

import { AnalysisExerciseRow, metaText } from './AnalysisExerciseRow';
import { renderWithProviders } from '@/testing/renderWithProviders';

const squat: AnalysisExerciseItem = {
  id: 'squat',
  name: 'Agachamento livre',
  groupId: 'legs',
  groupName: 'Quadríceps',
  workoutCount: 5,
  lastDate: '2026-11-28',
  maxLoadGrams: 67_600,
};

const press: AnalysisExerciseItem = {
  id: 'press',
  name: 'Crucifixo inclinado com halteres',
  groupId: 'chest',
  groupName: 'Peito',
  workoutCount: 6,
  lastDate: '2026-11-24',
  maxLoadGrams: 24_000,
};

const HIDDEN = { includeHiddenElements: true };

const textLayout = (...widths: number[]) => ({
  nativeEvent: { lines: widths.map((width) => ({ width })) },
});

/** The three measures of a row: its text column, its tag, and the lines of its name. */
async function measure(id: string, m: { row: number; tag: number; lines: number[] }) {
  await fireEvent(
    screen.getByTestId(`analysis-exercise-text-${id}`),
    'layout',
    layoutEvent(0, m.row),
  );
  await fireEvent(
    screen.getByTestId(`analysis-exercise-measure-tag-${id}`, HIDDEN),
    'layout',
    layoutEvent(0, m.tag),
  );
  await fireEvent(
    screen.getByTestId(`analysis-exercise-measure-${id}`, HIDDEN),
    'textLayout',
    textLayout(...m.lines),
  );
}

const inTitle = (id: string) => within(screen.getByTestId(`analysis-exercise-title-${id}`));
const inMeta = (id: string) => within(screen.getByTestId(`analysis-exercise-meta-${id}`));

describe('AnalysisExerciseRow', () => {
  it('puts the group tag beside a name that fits and on the meta line when it does not', async () => {
    await render(<AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />);

    // Until the three measures arrive, the tag is beside the name.
    expect(inTitle('squat').getByText('Quadríceps')).toBeOnTheScreen();

    await measure('squat', { row: 300, tag: 70, lines: [120] });
    expect(inTitle('squat').getByText('Quadríceps')).toBeOnTheScreen();
    expect(inMeta('squat').queryByText('Quadríceps')).not.toBeOnTheScreen();

    await measure('squat', { row: 300, tag: 70, lines: [230] });
    expect(inTitle('squat').queryByText('Quadríceps')).not.toBeOnTheScreen();
    const meta = screen.getByTestId('analysis-exercise-meta-squat');
    const [tag, text] = within(meta).getAllByText(/./);
    expect(tag).toHaveTextContent('Quadríceps');
    expect(text).toHaveTextContent('5 treinos · última vez em 28/11');
  });

  it('decides only once the three measures are in, in whatever order they come', async () => {
    await render(<AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />);
    const textColumn = screen.getByTestId('analysis-exercise-text-squat');
    const tagBox = screen.getByTestId('analysis-exercise-measure-tag-squat', HIDDEN);
    const copy = screen.getByTestId('analysis-exercise-measure-squat', HIDDEN);

    await fireEvent(copy, 'textLayout', textLayout(230));
    expect(inTitle('squat').getByText('Quadríceps')).toBeOnTheScreen();
    await fireEvent(tagBox, 'layout', layoutEvent(0, 70));
    expect(inTitle('squat').getByText('Quadríceps')).toBeOnTheScreen();
    await fireEvent(textColumn, 'layout', layoutEvent(0, 300));
    expect(inTitle('squat').queryByText('Quadríceps')).not.toBeOnTheScreen();
  });

  it('follows the latest measures when they arrive again', async () => {
    await render(<AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />);
    await measure('squat', { row: 300, tag: 70, lines: [230] });
    expect(inMeta('squat').getByText('Quadríceps')).toBeOnTheScreen();

    // The column gets wider (a different list width): now it fits.
    await fireEvent(
      screen.getByTestId('analysis-exercise-text-squat'),
      'layout',
      layoutEvent(0, 340),
    );
    expect(inTitle('squat').getByText('Quadríceps')).toBeOnTheScreen();

    // The font grows: the name takes two lines.
    await fireEvent(
      screen.getByTestId('analysis-exercise-measure-squat', HIDDEN),
      'textLayout',
      textLayout(340, 60),
    );
    expect(inMeta('squat').getByText('Quadríceps')).toBeOnTheScreen();

    // The tag is measured again, now narrower than before.
    await fireEvent(
      screen.getByTestId('analysis-exercise-measure-tag-squat', HIDDEN),
      'layout',
      layoutEvent(0, 40),
    );
    await fireEvent(
      screen.getByTestId('analysis-exercise-measure-squat', HIDDEN),
      'textLayout',
      textLayout(230),
    );
    expect(inTitle('squat').getByText('Quadríceps')).toBeOnTheScreen();
  });

  it('does not keep the measures of the exercise the row showed before', async () => {
    const { rerender } = await render(
      <AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />,
    );
    await measure('squat', { row: 300, tag: 70, lines: [230] });
    expect(inMeta('squat').getByText('Quadríceps')).toBeOnTheScreen();

    await rerender(<AnalysisExerciseRow item={press} query="" onPress={jest.fn()} />);

    expect(screen.queryByTestId('analysis-exercise-text-squat')).not.toBeOnTheScreen();
    // Without measures of its own, the new exercise has the tag beside the name.
    expect(inTitle('press').getByText('Peito')).toBeOnTheScreen();

    // Only the tag and the column are measured: the old lines do not complete them.
    await fireEvent(
      screen.getByTestId('analysis-exercise-text-press'),
      'layout',
      layoutEvent(0, 300),
    );
    await fireEvent(
      screen.getByTestId('analysis-exercise-measure-tag-press', HIDDEN),
      'layout',
      layoutEvent(0, 50),
    );
    expect(inTitle('press').getByText('Peito')).toBeOnTheScreen();

    await fireEvent(
      screen.getByTestId('analysis-exercise-measure-press', HIDDEN),
      'textLayout',
      textLayout(300, 40),
    );
    expect(inMeta('press').getByText('Peito')).toBeOnTheScreen();
  });

  it('keeps the name to two lines', async () => {
    await render(<AnalysisExerciseRow item={press} query="" onPress={jest.fn()} />);

    expect(inTitle('press').getByText('Crucifixo inclinado com halteres').props.numberOfLines).toBe(
      2,
    );
  });

  it('measures a hidden copy of the name, in the same style as the visible one', async () => {
    await render(<AnalysisExerciseRow item={squat} query="agach" onPress={jest.fn()} />);

    const visible = inTitle('squat').getByText('Agachamento livre');
    const copy = screen.getByTestId('analysis-exercise-measure-squat', HIDDEN);
    expect(screen.queryByTestId('analysis-exercise-measure-squat')).not.toBeOnTheScreen();
    expect(screen.getAllByText('Agachamento livre')).toHaveLength(1);

    expect(StyleSheet.flatten(copy.props.style)).toEqual(StyleSheet.flatten(visible.props.style));
    // The matched part is styled the same in both, so it takes the same width.
    const matchOfCopy = within(copy).getByText('Agach', HIDDEN);
    const matchOfName = within(visible).getByText('Agach');
    expect(StyleSheet.flatten(matchOfCopy.props.style)).toEqual(
      StyleSheet.flatten(matchOfName.props.style),
    );
    // It has the whole column, so the copy is not cut to two lines.
    expect(copy.props.numberOfLines).toBeUndefined();
  });

  it('hides the copy from accessibility and from touches, without taking room', async () => {
    await render(<AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />);

    const copy = screen.getByTestId('analysis-exercise-measure-squat', HIDDEN);
    let box = copy.parent;
    while (box && box.props.importantForAccessibility !== 'no-hide-descendants') box = box.parent;
    expect(box).not.toBeNull();
    expect(StyleSheet.flatten(box?.props.style)).toMatchObject({
      position: 'absolute',
      opacity: 0,
    });
  });

  it('writes "14 treinos · última vez em 28/11" and the singular', () => {
    expect(metaText({ ...squat, workoutCount: 14 })).toBe('14 treinos · última vez em 28/11');
    expect(metaText({ ...squat, workoutCount: 1, lastDate: '2026-03-05' })).toBe(
      '1 treino · última vez em 05/03',
    );
  });

  describe('the heaviest load (mockup 163, D29)', () => {
    it('shows it at the right in the accent, with "máx." under it, and reads it out', async () => {
      await render(<AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />);

      const max = within(screen.getByTestId('analysis-exercise-max-squat'));
      expect(max.getByText('67,6')).toHaveStyle({ color: colors.accent });
      expect(max.getByText('kg')).toBeOnTheScreen();
      expect(max.getByText('máx.')).toHaveStyle({ color: colors.textMuted });
      expect(screen.getByTestId('analysis-exercise-max-squat')).toHaveProp(
        'accessibilityLabel',
        'carga máxima 67,6 kg',
      );
    });

    it('leaves it out for an exercise never done with a load', async () => {
      await render(
        <AnalysisExerciseRow item={{ ...squat, maxLoadGrams: 0 }} query="" onPress={jest.fn()} />,
      );

      expect(screen.queryByTestId('analysis-exercise-max-squat')).not.toBeOnTheScreen();
      expect(screen.queryByText('máx.')).not.toBeOnTheScreen();
    });
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await render(<AnalysisExerciseRow item={squat} query="" onPress={onPress} />);

    await fireEvent.press(screen.getByTestId('analysis-exercise-row-squat'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps a tag of up to half the line whole on the meta line and cuts a longer one there (mockups 163, 217)', async () => {
    await render(<AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />);
    await measure('squat', { row: 300, tag: 70, lines: [230] });
    // The meta text wraps before a short tag is cut ("Quadríceps" stays whole, as in 163);
    // a tag wider than half the line stops there and is cut at one line.
    expect(screen.getByTestId('analysis-exercise-tag-squat')).toHaveStyle({
      flexShrink: 0,
      maxWidth: '50%',
    });
  });

  it('keeps the tag on the meta line when it is drawn narrower there', async () => {
    await render(<AnalysisExerciseRow item={squat} query="" onPress={jest.fn()} />);
    await measure('squat', { row: 300, tag: 200, lines: [120] });
    expect(inMeta('squat').getByText('Quadríceps')).toBeOnTheScreen();
    // Cut on the meta line, the tag draws a smaller box: that is not its width, so the drawn tag is
    // never measured (only the hidden copy is), and a layout event does not bubble to the column.
    expect(screen.getByTestId('analysis-exercise-tag-squat').props.onLayout).toBeUndefined();
    expect(inMeta('squat').getByText('Quadríceps')).toBeOnTheScreen();
  });

  describe('the whole name of a cut name (mockup 223)', () => {
    it('opens on a long press when the name takes more than two lines', async () => {
      await renderWithProviders(<AnalysisExerciseRow item={press} query="" onPress={jest.fn()} />);
      await measure('press', { row: 200, tag: 60, lines: [190, 190, 40] });
      await fireEvent(screen.getByTestId('analysis-exercise-row-press'), 'longPress');
      expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
    });

    it('does nothing when the name fits', async () => {
      await renderWithProviders(<AnalysisExerciseRow item={press} query="" onPress={jest.fn()} />);
      await measure('press', { row: 200, tag: 60, lines: [190, 40] });
      await fireEvent(screen.getByTestId('analysis-exercise-row-press'), 'longPress');
      expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
    });
  });
});
