import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { PlaceLine } from './PlaceLine';

describe('PlaceLine', () => {
  it('draws the pin and the name, read as "Local: …"', async () => {
    await render(<PlaceLine name="Smart Fit Centro" />);

    const line = screen.getByLabelText('Local: Smart Fit Centro');
    expect(line).toBeOnTheScreen();
    expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
  });

  it('keeps a long name on one line, cut with an ellipsis, inside the width of its parent', async () => {
    const name = 'Academia do Bairro Alto da Boa Vista 24h';
    await render(<PlaceLine name={name} variant="caption" />);

    expect(name).toHaveLength(40);
    const text = screen.getByText(name);
    expect(text.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(text.props.style)).toEqual(
      expect.objectContaining({ flexShrink: 1 }),
    );
  });
});
