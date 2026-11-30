import { render, screen } from '@testing-library/react-native';

import AnalysisScreen from './AnalysisScreen';

it('shows the title and the placeholder sentence', async () => {
  await render(<AnalysisScreen />);
  expect(screen.getByText('Análises')).toBeOnTheScreen();
  expect(screen.getByText('Chega numa próxima entrega.')).toBeOnTheScreen();
});
