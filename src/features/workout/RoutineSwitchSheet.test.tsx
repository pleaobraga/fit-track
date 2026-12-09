import { fireEvent, screen, within } from '@testing-library/react-native';

import type { StartOption } from '@/db/repositories/workoutQueries';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { RoutineSwitchSheet } from './RoutineSwitchSheet';
import { measureLines } from '@/testing/cutText';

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

async function show(options: StartOption[], onSelect = jest.fn()) {
  await renderWithProviders(
    <RoutineSwitchSheet
      visible
      options={options}
      nextDates={{}}
      currentRoutineId="r1"
      onSelect={onSelect}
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

  it('opens the whole name on a long press when it is cut, without choosing it (mockup 223)', async () => {
    const onSelect = jest.fn();
    await show(twelve, onSelect);
    await measureLines('switch-title-r3-measure', 3);
    await fireEvent(screen.getByTestId('switch-option-r3'), 'longPress');
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('does nothing on a long press when the name is not cut (mockup 223)', async () => {
    await show(twelve);
    await measureLines('switch-title-r3-measure', 1);
    await fireEvent(screen.getByTestId('switch-option-r3'), 'longPress');
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
