import { screen, within } from '@testing-library/react-native';

import type { StartOption } from '@/db/repositories/workoutQueries';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { RoutineSwitchSheet } from './RoutineSwitchSheet';

const option = (index: number): StartOption => ({
  routineId: `r${index}`,
  routineName: `Ficha ${index}`,
  variationCount: 1,
  variationIndex: 0,
  variationLabel: '',
  title: `Ficha ${index}`,
  titleParts: { name: `Ficha ${index}`, variation: null },
  groups: ['Peito'],
  exerciseCount: 5,
  estimatedSeconds: 2_400,
});

const twelve = Array.from({ length: 12 }, (_, index) => option(index + 1));

async function show(options: StartOption[]) {
  await renderWithProviders(
    <RoutineSwitchSheet
      visible
      options={options}
      nextDates={{}}
      currentRoutineId="r1"
      onSelect={jest.fn()}
      onClose={jest.fn()}
    />,
  );
}

describe('RoutineSwitchSheet', () => {
  it('scrolls the list inside the sheet and keeps the title and "Cancelar" out of it (mockup 218)', async () => {
    await show(twelve);
    const scroll = screen.getByTestId('switch-sheet-scroll');
    expect(scroll).toHaveProp('showsVerticalScrollIndicator', false);
    expect(within(scroll).getAllByRole('radio')).toHaveLength(12);
    expect(within(scroll).queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(within(scroll).queryByText('Qual ficha você vai fazer?')).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
  });

  it('gives each routine name up to two lines (mockup 219)', async () => {
    await show(twelve);
    expect(screen.getByText('Ficha 3')).toHaveProp('numberOfLines', 2);
  });
});
