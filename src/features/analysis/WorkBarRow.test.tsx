import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { WorkBarRow } from './WorkBarRow';

it('shows the label, the work and a proportional bar', async () => {
  await render(<WorkBarRow label="Supino reto" work={560_000} fraction={0.4} />);
  expect(screen.getByText('Supino reto')).toBeOnTheScreen();
  expect(screen.getByText('560 kg')).toHaveStyle({ color: colors.text });
  expect(screen.getByTestId('work-bar')).toHaveStyle({
    width: '40%',
    backgroundColor: colors.accent,
  });
});

it.each([
  [-0.2, '0%'],
  [Number.NaN, '0%'],
  [1, '100%'],
  [1.0000001, '100%'],
])('keeps the bar inside the row when the fraction is %s', async (fraction, width) => {
  await render(<WorkBarRow label="Supino reto" work={560_000} fraction={fraction} />);
  expect(screen.getByTestId('work-bar')).toHaveStyle({ width });
});

it('shows "0 kg" and no bar for zero work', async () => {
  await render(<WorkBarRow label="Tríceps na polia" work={0} fraction={0} />);
  expect(screen.getByText('0 kg')).toHaveStyle({ color: colors.textFaint });
  expect(screen.queryByTestId('work-bar')).toBeNull();
});

it('shows the total time of a timed exercise and no bar', async () => {
  await render(<WorkBarRow label="Prancha" work={0} fraction={0} timedSeconds={70} />);
  expect(screen.getByText('1 min 10 s')).toHaveStyle({ color: colors.textMuted });
  expect(screen.queryByText('0 kg')).toBeNull();
  expect(screen.queryByTestId('work-bar')).toBeNull();
});

it('still shows the work of an exercise that has timed sets too', async () => {
  await render(<WorkBarRow label="Supino reto" work={560_000} fraction={1} timedSeconds={40} />);
  expect(screen.getByText('560 kg')).toBeOnTheScreen();
  expect(screen.getByTestId('work-bar')).toBeOnTheScreen();
});

it('is one element that says the label and the work together', async () => {
  await render(<WorkBarRow label="Supino reto" work={560_000} fraction={0.4} />);
  expect(screen.getByLabelText('Supino reto, 560 kg')).toBeOnTheScreen();
  expect(screen.getByLabelText('Supino reto, 560 kg')).toHaveProp('accessible', true);
});

it('says "0 kg" for an exercise with nothing done', async () => {
  await render(<WorkBarRow label="Tríceps na polia" work={0} fraction={0} />);
  expect(screen.getByLabelText('Tríceps na polia, 0 kg')).toBeOnTheScreen();
});

it('never leaves the spoken label empty for a timed exercise with no seconds', async () => {
  await render(<WorkBarRow label="Prancha" work={0} fraction={0} timedSeconds={0} />);
  expect(screen.getByLabelText('Prancha, 0 segundos')).toBeOnTheScreen();
});

it('says the time of a timed exercise in words, as the comparisons do', async () => {
  await render(<WorkBarRow label="Prancha" work={0} fraction={0} timedSeconds={70} />);
  expect(screen.getByLabelText('Prancha, 1 minuto e 10 segundos')).toBeOnTheScreen();
  expect(screen.queryByLabelText(/1 min 10 s/)).toBeNull();
});
