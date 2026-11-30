import { render, screen } from '@testing-library/react-native';

import CalendarScreen from './CalendarScreen';

it('shows the title and the placeholder sentence', async () => {
  await render(<CalendarScreen />);
  expect(screen.getByText('Calendário')).toBeOnTheScreen();
  expect(screen.getByText('Chega numa próxima entrega.')).toBeOnTheScreen();
});
