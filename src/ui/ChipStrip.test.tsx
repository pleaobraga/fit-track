import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { ChipStrip } from './ChipStrip';

const choices = [
  { key: 'b', label: 'Bluefit Savassi' },
  { key: 'a', label: 'Smart Fit Centro' },
  { key: 'all', label: 'Todos' },
];

it('draws a chip per choice in the order given, the chosen one selected, and reports a press', async () => {
  const onChange = jest.fn();
  await render(<ChipStrip testID="strip" choices={choices} value="a" onChange={onChange} />);

  const chips = within(screen.getByTestId('strip')).getAllByRole('button');
  expect(chips.map((chip) => within(chip).getByText(/./).props.children)).toEqual([
    'Bluefit Savassi',
    'Smart Fit Centro',
    'Todos',
  ]);
  expect(chips.map((chip) => chip.props.accessibilityState.selected)).toEqual([false, true, false]);

  await fireEvent.press(screen.getByText('Todos'));
  expect(onChange).toHaveBeenCalledWith('all');
});

it('scrolls sideways with the bar hidden', async () => {
  await render(<ChipStrip testID="strip" choices={choices} value="a" onChange={() => {}} />);
  const strip = screen.getByTestId('strip');
  expect(strip.props.horizontal).toBe(true);
  expect(strip.props.showsHorizontalScrollIndicator).toBe(false);
  expect(strip.props.keyboardShouldPersistTaps).toBe('handled');
});

it('is 48 dp high around its 32 dp chips, whose touch reaches 48 dp (validation point F)', async () => {
  await render(<ChipStrip testID="strip" choices={choices} value="a" onChange={() => {}} />);
  const strip = screen.getByTestId('strip');
  expect(StyleSheet.flatten(strip.props.contentContainerStyle)).toMatchObject({
    paddingVertical: 8,
  });
  expect(screen.getAllByRole('button')[0]?.props.hitSlop).toEqual({ top: 8, bottom: 8 });
});
