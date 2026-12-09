import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';

import { FitFirst } from './FitFirst';

const layout = (width: number) => ({ nativeEvent: { layout: { width, height: 16, x: 0, y: 0 } } });
const hidden = { includeHiddenElements: true };

async function show() {
  await renderWithProviders(
    <FitFirst
      testID="fit"
      candidates={['3 exercícios · sem descanso', '3 exercícios']}
      render={(text) => <Text>{text}</Text>}
    />,
  );
}

async function measure(room: number, widths: number[]) {
  await fireEvent(screen.getByTestId('fit'), 'layout', layout(room));
  for (const [index, width] of widths.entries())
    await fireEvent(screen.getByTestId(`fit-measure-${index}`, hidden), 'layout', layout(width));
}

describe('FitFirst (mockup 251 · Tela 2)', () => {
  it('draws the shortest before the measures arrive', async () => {
    await show();
    expect(screen.getByText('3 exercícios')).toBeOnTheScreen();
    expect(screen.queryByText('3 exercícios · sem descanso')).not.toBeOnTheScreen();
  });

  it('draws the first candidate that fits the room', async () => {
    await show();
    await measure(200, [170, 70]);
    expect(screen.getByText('3 exercícios · sem descanso')).toBeOnTheScreen();
    expect(screen.queryByText('3 exercícios')).not.toBeOnTheScreen();
  });

  it('takes a candidate exactly as wide as the room as fitting', async () => {
    await show();
    await measure(170, [170.4, 70]);
    expect(screen.getByText('3 exercícios · sem descanso')).toBeOnTheScreen();
  });

  it('falls to the next one, and draws the last when none fits', async () => {
    await show();
    await measure(120, [170, 70]);
    expect(screen.getByText('3 exercícios')).toBeOnTheScreen();
    await measure(50, [170, 70]);
    expect(screen.getByText('3 exercícios')).toBeOnTheScreen();
  });

  it('takes the rest of the row only without a style of its own, so a row can wrap it below', async () => {
    await renderWithProviders(
      <FitFirst
        candidates={['a']}
        render={(text) => <Text>{text}</Text>}
        style={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto' }}
      />,
    );
    const style = StyleSheet.flatten(screen.getByTestId('fit-first').props.style);
    // `flex: 1` would make the basis 0 in Yoga, whatever `flexBasis` says.
    expect(style.flex).toBeUndefined();
    expect(style.flexBasis).toBe('auto');
  });
});
