import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { StartOption } from '@/db/repositories/workoutQueries';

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
});
