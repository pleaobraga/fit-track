import { screen } from '@testing-library/react-native';

/**
 * Expects `message` on the screen in the aviso toast, not in the confirmation or the error
 * toast. For tests only.
 */
export function expectWarning(message: string): void {
  expect(screen.getByText(message)).toBeOnTheScreen();
  expect(screen.getByTestId('toast').props['data-kind']).toBe('warning');
}
