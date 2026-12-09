import { fireEvent, screen, within } from '@testing-library/react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';
import { scrollToOf } from '@/testing/scrollViewProbe';

import { RoundSheet, type RoundRow } from './RoundSheet';

const rows = (count: number, now: number): RoundRow[] =>
  Array.from({ length: count }, (_, index) => ({
    name: `Exercício ${index + 1}`,
    line: `Trab. 2 · 20 kg × 10`,
    state: index < now ? 'done' : index === now ? 'now' : 'todo',
  }));

async function show(list: RoundRow[]) {
  return renderWithProviders(
    <RoundSheet
      visible
      title="Série gigante · volta 2 de 4"
      rows={list}
      onPressRow={jest.fn()}
      onSeparate={jest.fn()}
      onClose={jest.fn()}
    />,
  );
}

const rowLayout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 320, height: 58 } } });

describe('RoundSheet (mockup 244 · opção 2)', () => {
  it('scrolls the exercises inside, at most 80% of the screen, title and "Separar" outside', async () => {
    await show(rows(11, 8));
    expect(screen.getByTestId('round-sheet')).toHaveStyle({ maxHeight: '80%' });
    const scroll = screen.getByTestId('round-sheet-scroll');
    expect(scroll).toHaveProp('showsVerticalScrollIndicator', false);
    expect(within(scroll).getAllByRole('button')).toHaveLength(11);
    expect(within(scroll).queryByText('Série gigante · volta 2 de 4')).toBeNull();
    expect(within(scroll).queryByText('Separar só neste treino')).toBeNull();
    expect(screen.getByText('Separar só neste treino')).toBeOnTheScreen();
  });

  it('gives an exercise name up to two lines', async () => {
    await show(rows(3, 0));
    expect(screen.getByText('Exercício 1')).toHaveProp('numberOfLines', 2);
  });

  it('opens scrolled to the exercise of the turn, with the one before it in view', async () => {
    await show(rows(11, 8));
    const scrollTo = scrollToOf('round-sheet-scroll');
    await fireEvent(screen.getByTestId('round-sheet-scroll'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
    });
    await fireEvent(screen.getByTestId('round-sheet-scroll'), 'contentSizeChange', 320, 638);
    await fireEvent(screen.getByTestId('round-row-8'), 'layout', rowLayout(464));
    expect(scrollTo).toHaveBeenCalledWith({ y: 464 - 58, animated: false });
  });

  it('does not scroll a list that fits', async () => {
    await show(rows(3, 2));
    const scrollTo = scrollToOf('round-sheet-scroll');
    scrollTo.mockClear();
    await fireEvent(screen.getByTestId('round-sheet-scroll'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 300 } },
    });
    await fireEvent(screen.getByTestId('round-sheet-scroll'), 'contentSizeChange', 320, 174);
    await fireEvent(screen.getByTestId('round-row-2'), 'layout', rowLayout(116));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
