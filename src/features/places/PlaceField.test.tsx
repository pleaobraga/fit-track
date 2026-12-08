import { fireEvent, render, screen } from '@testing-library/react-native';

import { PlaceField } from './PlaceField';

describe('PlaceField', () => {
  it('reads the place and draws the arrow only when it can be changed', async () => {
    const onPress = jest.fn();
    const view = await render(<PlaceField name="Smart Fit Centro" onPress={onPress} />);
    expect(
      screen.getByRole('button', { name: 'Local: Smart Fit Centro, trocar' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByTestId('place-field-arrow', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Local: Smart Fit Centro, trocar' }));
    expect(onPress).toHaveBeenCalledTimes(1);

    await view.rerender(<PlaceField name="Smart Fit Centro" />);
    expect(screen.getByLabelText('Local: Smart Fit Centro')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
    expect(
      screen.queryByTestId('place-field-arrow', { includeHiddenElements: true }),
    ).not.toBeOnTheScreen();
  });
});
