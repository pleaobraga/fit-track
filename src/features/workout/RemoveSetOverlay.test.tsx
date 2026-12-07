import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';

import { RemoveSetOverlay } from './RemoveSetOverlay';

const anchor = { x: 100, y: 300, width: 50 };

async function setup(overrides: Partial<Parameters<typeof RemoveSetOverlay>[0]> = {}) {
  const onRemove = jest.fn();
  const onCancel = jest.fn();
  await render(
    <RemoveSetOverlay
      anchor={anchor}
      label="Trab. 3"
      onRemove={onRemove}
      onCancel={onCancel}
      {...overrides}
    />,
  );
  return { onRemove, onCancel };
}

const theX = () => screen.getByRole('button', { name: 'Remover Trab. 3' });

it('places the X at the top right corner of the measured plate', async () => {
  await setup();
  const style = StyleSheet.flatten(theX().props.style);
  expect(style).toMatchObject({ position: 'absolute', left: 136, top: 288 });
  expect(style.opacity).not.toBe(0);
});

it('does not offer the X until the plate is measured', async () => {
  const { onRemove, onCancel } = await setup({ anchor: null });

  expect(screen.queryByRole('button', { name: 'Remover Trab. 3' })).not.toBeOnTheScreen();
  expect(screen.queryByTestId('remove-set-icon', { includeHiddenElements: true })).toBeNull();
  // A press where the X would be is a press on the backdrop: it cancels and removes nothing.
  await fireEvent.press(screen.getByRole('button', { name: 'Cancelar remoção' }));

  expect(onRemove).not.toHaveBeenCalled();
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it('draws the X as a full red circle of 26 with the close icon in the background colour', async () => {
  await setup();
  expect(StyleSheet.flatten(theX().props.style)).toMatchObject({
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.danger,
    // The ring of the screen's own colour, around the circle and not inside it.
    boxShadow: `0 0 0 3px ${colors.background}`,
  });
  expect(theX().props.hitSlop).toBe(9);
  const icon = screen.getByTestId('remove-set-icon', { includeHiddenElements: true });
  expect(icon.props.className).toBe('lucide lucide-x');
  expect(icon.props.width).toBe(15);
  expect(icon.props.stroke).toBe(colors.background);
});

it('removes on the X and does not cancel', async () => {
  const { onRemove, onCancel } = await setup();
  await fireEvent.press(theX());
  expect(onRemove).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
});

it('cancels on a press anywhere else and on the back button', async () => {
  const { onRemove, onCancel } = await setup();

  await fireEvent.press(screen.getByRole('button', { name: 'Cancelar remoção' }));
  expect(onCancel).toHaveBeenCalledTimes(1);

  await fireEvent(screen.getByTestId('remove-set-modal'), 'requestClose');
  expect(onCancel).toHaveBeenCalledTimes(2);
  expect(onRemove).not.toHaveBeenCalled();
});

it('is a transparent modal without animation that covers the status bar', async () => {
  await setup();
  const modal = screen.getByTestId('remove-set-modal');
  expect(modal.props).toMatchObject({
    transparent: true,
    animationType: 'none',
    statusBarTranslucent: true,
  });
});
