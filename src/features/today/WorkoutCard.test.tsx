import { render, screen, within } from '@testing-library/react-native';

import { WorkoutCard } from './WorkoutCard';

const LONG = 'Ficha de hipertrofia de membros superiores com ênfase em peito, ombros e tríceps';
const title = { name: LONG, variation: null };

describe('WorkoutCard (mockup 219 · option 1)', () => {
  it('draws "Em andamento" above the name and gives the name three lines', async () => {
    await render(<WorkoutCard title={title} detail="26 min" setsProgress="3/12" groups={[]} />);
    const row = screen.getByTestId('workout-status-row');
    expect(within(row).getByText('Em andamento')).toBeOnTheScreen();
    expect(within(row).queryByText(LONG)).toBeNull();
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 3);
  });

  it('draws "Feito" above the name too', async () => {
    await render(<WorkoutCard title={title} detail="48 min" groups={[]} onPress={jest.fn()} />);
    expect(within(screen.getByTestId('workout-status-row')).getByText('Feito')).toBeOnTheScreen();
  });

  it('draws "Não concluído" above the name too', async () => {
    await render(
      <WorkoutCard title={title} detail="20 min" groups={[]} notConcluded onPress={jest.fn()} />,
    );
    const row = screen.getByTestId('workout-status-row');
    expect(within(row).getByTestId('workout-status-not-done')).toBeOnTheScreen();
  });

  it('has no status row without a status', async () => {
    await render(<WorkoutCard title={title} detail="20 min" groups={[]} />);
    expect(screen.queryByTestId('workout-status-row')).toBeNull();
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 3);
  });
});
