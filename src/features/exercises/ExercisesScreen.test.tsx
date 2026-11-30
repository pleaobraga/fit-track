import { render, screen } from '@testing-library/react-native';

import ExercisesScreen from './ExercisesScreen';

it('shows only the title for now', async () => {
  await render(<ExercisesScreen />);
  expect(screen.getByText('Exercícios')).toBeOnTheScreen();
  expect(screen.queryByText('Chega numa próxima entrega.')).not.toBeOnTheScreen();
});
