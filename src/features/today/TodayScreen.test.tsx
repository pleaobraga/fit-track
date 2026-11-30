import { render, screen } from '@testing-library/react-native';

import TodayScreen from './TodayScreen';

it('shows the Hoje title', async () => {
  await render(<TodayScreen />);
  expect(screen.getByText('Hoje')).toBeOnTheScreen();
});
