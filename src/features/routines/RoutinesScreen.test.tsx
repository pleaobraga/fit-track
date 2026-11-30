import { render, screen } from '@testing-library/react-native';

import RoutinesScreen from './RoutinesScreen';

it('shows only the title for now', async () => {
  await render(<RoutinesScreen />);
  expect(screen.getByText('Fichas')).toBeOnTheScreen();
  expect(screen.queryByText('Chega numa próxima entrega.')).not.toBeOnTheScreen();
});
