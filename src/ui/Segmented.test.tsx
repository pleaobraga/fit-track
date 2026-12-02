import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { fontFamilies } from '@/theme/tokens';

import { Segmented } from './Segmented';

type Mode = 'interval' | 'weekdays';

const options: { value: Mode; label: string }[] = [
  { value: 'interval', label: 'Descanso em dias' },
  { value: 'weekdays', label: 'Dias da semana' },
];

/** The radiogroup view is not an accessible element, so it is reached through one of its options. */
function groupOf(name: string) {
  const group = screen.getByRole('radio', { name }).parent;
  if (group === null) throw new Error('the option has no group');
  return group;
}

it('reports the chosen value', async () => {
  const onChange = jest.fn();
  await render(<Segmented options={options} value="interval" onChange={onChange} />);
  await fireEvent.press(screen.getByText('Dias da semana'));
  expect(onChange).toHaveBeenCalledWith('weekdays');
});

it('marks the current option as selected', async () => {
  await render(<Segmented options={options} value="interval" onChange={() => {}} />);
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Dias da semana' })).not.toBeChecked();
});

it('fills the selected option with the colour it is given', async () => {
  await render(
    <Segmented options={options} value="interval" onChange={() => {}} selectedColor="#5B9BF0" />,
  );
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toHaveStyle({
    backgroundColor: '#5B9BF0',
  });
  expect(screen.getByRole('radio', { name: 'Dias da semana' })).not.toHaveStyle({
    backgroundColor: '#5B9BF0',
  });
});

it('draws a compact segmented control', async () => {
  await render(<Segmented options={options} value="interval" onChange={() => {}} compact />);
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toHaveStyle({
    paddingVertical: 5,
    paddingHorizontal: 9,
  });
  expect(screen.getByText('Descanso em dias')).toHaveStyle({ fontSize: 11.5 });
  expect(groupOf('Descanso em dias')).toHaveStyle({ alignSelf: 'flex-start' });
});

it('keeps the regular size when it is not compact', async () => {
  await render(<Segmented options={options} value="interval" onChange={() => {}} />);
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toHaveStyle({
    minHeight: 44,
    flex: 1,
  });
  expect(screen.getByText('Descanso em dias')).toHaveStyle({ fontSize: 13 });
  expect(groupOf('Descanso em dias')).not.toHaveStyle({ alignSelf: 'flex-start' });
});

describe('compact option width', () => {
  const compareOptions = [
    { value: 'previous', label: 'vez anterior' },
    { value: 'samePosition', label: 'mesma posição' },
  ];
  const HIDDEN = { includeHiddenElements: true };

  /** Every drawing of a label: the visible one and, in a compact control, the hidden one that sizes it. */
  const drawingsOf = (label: string) => screen.getAllByText(label, HIDDEN);

  it('sizes each option for its heavier label, so the width does not depend on the selection', async () => {
    const { rerender } = await render(
      <Segmented options={compareOptions} value="previous" onChange={() => {}} compact />,
    );
    const reserved = (label: string) => {
      const [first, second] = drawingsOf(label);
      expect(second).toBeDefined();
      return StyleSheet.flatten(first?.props.style);
    };
    const selectedFirst = reserved('vez anterior');
    const unselectedSecond = reserved('mesma posição');
    await rerender(
      <Segmented options={compareOptions} value="samePosition" onChange={() => {}} compact />,
    );

    // The label that sizes the option is the heavy one whichever way the control is set.
    for (const style of [selectedFirst, unselectedSecond]) {
      expect(style.fontFamily).toBe(fontFamilies.semiBold);
      expect(style.fontSize).toBe(11.5);
    }
    expect(reserved('vez anterior')).toEqual(selectedFirst);
    expect(reserved('mesma posição')).toEqual(unselectedSecond);
  });

  it('draws the visible label whole, on one line, in the weight of its state', async () => {
    await render(
      <Segmented options={compareOptions} value="samePosition" onChange={() => {}} compact />,
    );

    const unselected = screen.getByText('vez anterior');
    const selected = screen.getByText('mesma posição');
    expect(unselected).toHaveStyle({ fontFamily: fontFamilies.medium });
    expect(selected).toHaveStyle({ fontFamily: fontFamilies.semiBold });
    for (const label of [unselected, selected]) {
      expect(label).toHaveProp('numberOfLines', 1);
      expect(label).toHaveProp('ellipsizeMode', 'clip');
    }
    // The hidden label that sizes the option is not read out, and the option is named once.
    expect(drawingsOf('vez anterior')).toHaveLength(2);
    expect(screen.getAllByText('vez anterior')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'vez anterior' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'mesma posição' })).toBeChecked();
  });

  it('leaves the regular control as it was: one label per option', async () => {
    await render(<Segmented options={compareOptions} value="previous" onChange={() => {}} />);

    expect(drawingsOf('vez anterior')).toHaveLength(1);
    expect(screen.getByText('vez anterior')).not.toHaveProp('numberOfLines');
  });
});
