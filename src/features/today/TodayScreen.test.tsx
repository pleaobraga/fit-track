import { fireEvent, render, screen } from '@testing-library/react-native';

import TodayScreen from './TodayScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockReset());

describe('TodayScreen', () => {
  it('shows the title and the placeholder sentence', async () => {
    await render(<TodayScreen />);
    expect(screen.getByText('Hoje')).toBeOnTheScreen();
    expect(screen.getByText('Chega numa próxima entrega.')).toBeOnTheScreen();
  });

  it('opens the settings from the button at the top', async () => {
    await render(<TodayScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Configurações' }));
    expect(mockPush).toHaveBeenCalledWith('/settings');
  });
});
