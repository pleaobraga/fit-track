import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from './Button';

it('calls onPress', async () => {
  const onPress = jest.fn();
  await render(<Button label="Salvar" onPress={onPress} variant="primary" />);
  await fireEvent.press(screen.getByText('Salvar'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('does not call onPress when disabled', async () => {
  const onPress = jest.fn();
  await render(<Button label="Salvar" onPress={onPress} variant="primary" disabled />);
  await fireEvent.press(screen.getByText('Salvar'));
  expect(onPress).not.toHaveBeenCalled();
});
