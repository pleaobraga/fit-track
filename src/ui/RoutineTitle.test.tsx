import { render, screen } from '@testing-library/react-native';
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
});
