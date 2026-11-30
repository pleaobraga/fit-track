import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { PlaceholderScreen } from './PlaceholderScreen';

describe('PlaceholderScreen', () => {
  it('shows the title and the message', async () => {
    await render(<PlaceholderScreen title="Análises" message="Chega numa próxima entrega." />);
    expect(screen.getByText('Análises')).toBeOnTheScreen();
    expect(screen.getByText('Chega numa próxima entrega.')).toBeOnTheScreen();
  });

  it('shows only the title when there is no message', async () => {
    await render(<PlaceholderScreen title="Fichas" />);
    expect(screen.getByText('Fichas')).toBeOnTheScreen();
  });

  it('shows what is given for the top right', async () => {
    await render(<PlaceholderScreen title="Hoje" right={<Text>direita</Text>} />);
    expect(screen.getByText('direita')).toBeOnTheScreen();
  });
});
