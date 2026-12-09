import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { StartOption } from '@/db/repositories/workoutQueries';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { StartRow } from './StartRow';

const option: StartOption = {
  routineId: 'r1',
  routineName: 'Ficha de hipertrofia',
  variationCount: 2,
  variationIndex: 0,
  variationLabel: 'Superiores',
  title: 'Ficha de hipertrofia, variação Superiores',
  titleParts: { name: 'Ficha de hipertrofia', variation: 'Superiores' },
  groups: ['Peito'],
  exerciseCount: 5,
  estimatedSeconds: 2_400,
};

describe('StartRow ("Outras fichas")', () => {
  it('sends the variation tag below a name that leaves no room for it (mockup 219 · option 1)', async () => {
    await render(<StartRow option={option} onStart={jest.fn()} />);
    expect(StyleSheet.flatten(screen.getByTestId('start-title-r1').props.style).flexWrap).toBe(
      'wrap',
    );
    expect(screen.getByText('Ficha de hipertrofia')).toHaveProp('numberOfLines', 1);
  });

  it('opens the whole name on a long press when it is cut (mockup 223)', async () => {
    await renderWithProviders(<StartRow option={option} onStart={jest.fn()} />);
    await measureLines(`start-title-r1-measure`, 3);
    await fireEvent(screen.getByTestId('start-row-r1'), 'longPress');
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name is not cut (mockup 223)', async () => {
    await renderWithProviders(<StartRow option={option} onStart={jest.fn()} />);
    await measureLines(`start-title-r1-measure`, 1);
    await fireEvent(screen.getByTestId('start-row-r1'), 'longPress');
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });

  it('opens the whole name on a tap of a card that starts nothing (mockup 223)', async () => {
    await renderWithProviders(<StartRow option={option} />);
    await measureLines('start-title-r1-measure', 2);
    await fireEvent.press(screen.getByText('Ficha de hipertrofia'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('writes an estimate of an hour or more in hours and minutes', async () => {
    await render(<StartRow option={{ ...option, estimatedSeconds: 76_920 }} onStart={jest.fn()} />);
    expect(screen.getByText('21 h 22 min')).toBeOnTheScreen();
  });
});
