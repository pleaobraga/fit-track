import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';

import { RoutineTitle } from './RoutineTitle';

const renderTitle = render;

const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

describe('RoutineTitle', () => {
  it('draws the routine name and the variation as a tag beside it', async () => {
    await renderTitle(<RoutineTitle parts={{ name: 'Ficha A', variation: 'A1' }} />);

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
  });

  it('draws the name alone for a routine with no variation to show', async () => {
    await renderTitle(<RoutineTitle parts={{ name: 'Ficha C', variation: null }} />);

    expect(screen.getAllByText(/./)).toHaveLength(1);
  });

  it('keeps the tag on the line of a one-line name, which gives way to it', async () => {
    await renderTitle(
      <RoutineTitle
        testID="title"
        parts={{ name: 'Ficha A', variation: 'A1' }}
        numberOfLines={1}
      />,
    );

    expect(styleOf('title').flexWrap).toBeUndefined();
    expect(screen.getByText('Ficha A')).toHaveStyle({ flexShrink: 1 });
  });

  it('sends the tag to the line below when it is told to and the name leaves no room (mockup 140)', async () => {
    await renderTitle(
      <RoutineTitle
        testID="title"
        parts={{ name: 'Peito, ombro e costas', variation: 'Foco peito' }}
        variant="heading"
        numberOfLines={1}
        tagWraps
      />,
    );

    // The row wraps, so the tag falls under a name that takes the whole line; the name stays on
    // one line and is cut by itself.
    expect(styleOf('title').flexWrap).toBe('wrap');
    const name = screen.getByText('Peito, ombro e costas');
    expect(name).toHaveProp('numberOfLines', 1);
    expect(name).toHaveStyle({ flexShrink: 1 });
    expect(screen.getByText('Foco peito')).toHaveProp('numberOfLines', 1);
  });

  it('writes the name small and in the colour it is given, for a line of a list', async () => {
    await renderTitle(
      <RoutineTitle
        parts={{ name: 'Ficha A', variation: 'Inferiores' }}
        variant="caption"
        color={colors.textMuted}
        numberOfLines={1}
        tagWraps
      />,
    );

    expect(screen.getByText('Ficha A')).toHaveStyle({ fontSize: 12, color: colors.textMuted });
    // The tag keeps its accent colour.
    expect(screen.getByText('Inferiores')).toHaveStyle({ color: colors.accent });
  });

  describe('says when the name is cut (mockup 223)', () => {
    const HIDDEN = { includeHiddenElements: true };
    const lines = (count: number) => ({
      nativeEvent: { lines: Array.from({ length: count }, () => ({ width: 100 })) },
    });
    const show = (name: string, onCutChange?: (cut: boolean) => void) => (
      <RoutineTitle
        testID="title"
        parts={{ name, variation: 'A1' }}
        numberOfLines={2}
        onCutChange={onCutChange}
      />
    );

    it('is not cut before it is measured', async () => {
      const onCutChange = jest.fn();
      await renderTitle(show('Ficha A', onCutChange));
      expect(onCutChange).not.toHaveBeenCalledWith(true);
    });

    it('is cut when the whole name takes more lines than it has, and not when a new one fits', async () => {
      const onCutChange = jest.fn();
      await renderTitle(show('Uma ficha de nome muito longo', onCutChange));
      await fireEvent(screen.getByTestId('title-measure', HIDDEN), 'textLayout', lines(3));
      expect(onCutChange).toHaveBeenLastCalledWith(true);

      await screen.rerender(show('Ficha A', onCutChange));
      await fireEvent(screen.getByTestId('title-measure', HIDDEN), 'textLayout', lines(1));
      expect(onCutChange).toHaveBeenLastCalledWith(false);
    });

    it('draws no hidden copy when nobody listens', async () => {
      await renderTitle(show('Ficha A'));
      expect(screen.queryByTestId('title-measure', HIDDEN)).not.toBeOnTheScreen();
    });
  });
});
