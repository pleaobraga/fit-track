import { fireEvent, render, screen } from '@testing-library/react-native';

import { PlaceField } from './PlaceField';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';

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

  it('opens the whole name of a place on a long press when it is cut (mockup 223)', async () => {
    await renderWithProviders(<PlaceField name="Smart Fit Centro" onPress={jest.fn()} />);
    await measureLines(`place-field-name-measure`, 2);
    await fireEvent(
      screen.getByRole('button', { name: 'Local: Smart Fit Centro, trocar' }),
      'longPress',
    );
    expect(screen.getByText('LOCAL')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name of a place is whole (mockup 223)', async () => {
    await renderWithProviders(<PlaceField name="Smart Fit Centro" onPress={jest.fn()} />);
    await measureLines(`place-field-name-measure`, 1);
    await fireEvent(
      screen.getByRole('button', { name: 'Local: Smart Fit Centro, trocar' }),
      'longPress',
    );
    expect(screen.queryByText('LOCAL')).not.toBeOnTheScreen();
  });

  it('opens the whole name on a tap of a field that cannot be changed (mockup 223)', async () => {
    await renderWithProviders(<PlaceField name="Smart Fit Centro" />);
    await measureLines('place-field-name-measure', 2);
    await fireEvent.press(screen.getByText('Smart Fit Centro'));
    expect(screen.getByText('LOCAL')).toBeOnTheScreen();
  });
});
