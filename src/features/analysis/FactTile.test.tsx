import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { FactTile } from './FactTile';

it('shows the label, the figure and the note', async () => {
  await render(<FactTile label="Treinos" value="4" note="65 séries de trabalho" />);
  expect(screen.getByText('Treinos')).toBeOnTheScreen();
  expect(screen.getByText('4')).toBeOnTheScreen();
  expect(screen.getByText('65 séries de trabalho')).toBeOnTheScreen();
});

it('draws the difference before the note when it went up or down', async () => {
  await render(
    <FactTile
      label="Trabalho"
      value="12.400 kg"
      note="que na semana anterior"
      diff={{ direction: 'up', text: '1.440 kg', spoken: '1.440 kg a mais' }}
    />,
  );
  expect(screen.getByTestId('diff-up')).toBeOnTheScreen();
  expect(screen.getByText('1.440 kg')).toHaveStyle({ color: colors.up });
  expect(screen.getByText('que na semana anterior')).toBeOnTheScreen();
});

it('draws only the note for no change', async () => {
  await render(
    <FactTile
      label="Trabalho"
      value="12.400 kg"
      note="igual à semana anterior"
      diff={{ direction: 'same', text: '', spoken: 'igual' }}
    />,
  );
  expect(screen.getByText('igual à semana anterior')).toBeOnTheScreen();
  expect(screen.queryByText('=')).toBeNull();
  expect(screen.queryByTestId('diff-up')).toBeNull();
  expect(screen.queryByTestId('diff-down')).toBeNull();
});
