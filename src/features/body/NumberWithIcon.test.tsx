import { screen, within } from '@testing-library/react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';

import { NumberWithIcon } from './NumberWithIcon';

describe('NumberWithIcon', () => {
  it('puts the icon beside the value, not beside the label', async () => {
    await renderWithProviders(
      <NumberWithIcon
        testID="hrv"
        label="HRV"
        icon="activity"
        iconColor="#5EEAD4"
        value="46"
        unit="ms"
        note="na média"
      />,
    );
    const valueLine = screen.getByTestId('hrv-value');
    expect(within(valueLine).getByText('46')).toBeOnTheScreen();
    expect(within(valueLine).getByText('ms')).toBeOnTheScreen();
    expect(within(valueLine).queryByText('HRV')).toBeNull();
    expect(within(valueLine).getByTestId('hrv-icon', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('na média')).toBeOnTheScreen();
  });
});
