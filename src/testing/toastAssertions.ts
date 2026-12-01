import { screen } from '@testing-library/react-native';

/**
 * Expects `message` on the screen in the aviso toast (the info icon), not in the confirmation
 * toast (the check icon). For tests only.
 */
export function expectWarning(message: string): void {
  expect(screen.getByText(message)).toBeOnTheScreen();
  const icon = screen.getByTestId('toast-icon', { includeHiddenElements: true });
  expect(icon.props.className).toBe('lucide lucide-info');
}
