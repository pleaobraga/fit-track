import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors, fontFamilies } from '@/theme/tokens';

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

it('draws an option 48 high (point F), and 34 high when low, with the touch still reaching 44', async () => {
  const view = await render(<Segmented options={options} value="interval" onChange={() => {}} />);
  expect(screen.getByRole('radio', { name: 'Dias da semana' })).toHaveStyle({ minHeight: 48 });
  await view.rerender(<Segmented options={options} value="interval" onChange={() => {}} low />);
  const option = screen.getByRole('radio', { name: 'Dias da semana' });
  expect(option).toHaveStyle({ minHeight: 34 });
  expect(option.props.hitSlop).toEqual({ top: 5, bottom: 5 });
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

it('draws a recessed track with a surface2 selected pill and coloured text when requested', async () => {
  await render(
    <Segmented
      options={options}
      value="interval"
      onChange={() => {}}
      selectedTextColor={colors.accent}
      recessed
      low
    />,
  );
  expect(groupOf('Descanso em dias')).toHaveStyle({
    backgroundColor: colors.surface0,
    borderWidth: 1,
    borderColor: colors.line1,
  });
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toHaveStyle({
    backgroundColor: colors.surface2,
  });
  expect(screen.getByText('Descanso em dias')).toHaveStyle({ color: colors.accent });
  expect(screen.getByText('Dias da semana')).toHaveStyle({ color: colors.textMuted });
});

it('draws a compact segmented control', async () => {
  await render(<Segmented options={options} value="interval" onChange={() => {}} compact />);
  // 9 dp each side of the label: 8 of the option and 1 of the box that sizes the label.
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toHaveStyle({
    paddingVertical: 5,
    paddingHorizontal: 8,
  });
  expect(screen.getByText('Descanso em dias')).toHaveStyle({ fontSize: 11.5 });
  expect(groupOf('Descanso em dias')).toHaveStyle({ alignSelf: 'flex-start' });
});

it('keeps the regular size when it is not compact', async () => {
  await render(<Segmented options={options} value="interval" onChange={() => {}} />);
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toHaveStyle({
    minHeight: 48,
    flex: 1,
  });
  expect(screen.getByText('Descanso em dias')).toHaveStyle({ fontSize: 13 });
  expect(groupOf('Descanso em dias')).not.toHaveStyle({ alignSelf: 'flex-start' });
  expect(screen.getByRole('radio', { name: 'Descanso em dias' })).toHaveStyle({
    paddingHorizontal: 8,
  });
  expect(screen.getByText('Descanso em dias').props.numberOfLines).toBeUndefined();
});

it('brings the labels closer to the edges and keeps them on one line in a dense control', async () => {
  const four = [
    { value: 'workouts', label: 'Treinos' },
    { value: 'exercises', label: 'Exercícios' },
    { value: 'week', label: 'Semana' },
    { value: 'simulator', label: 'Simulador' },
  ];
  await render(<Segmented options={four} value="workouts" onChange={() => {}} dense />);
  expect(screen.getByRole('radio', { name: 'Exercícios' })).toHaveStyle({
    paddingHorizontal: 2,
    minHeight: 48,
    flex: 1,
  });
  expect(screen.getByText('Exercícios').props.numberOfLines).toBe(1);
  expect(screen.getByText('Exercícios')).toHaveStyle({ fontSize: 13 });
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

  describe('no label is laid out in a box of exactly its own width', () => {
    const boxOf = (label: string, which: 'sizing' | 'visible') => {
      const [hidden, visible] = drawingsOf(label);
      const box = (which === 'sizing' ? hidden : visible)?.parent;
      if (box === null || box === undefined) throw new Error('the label has no box');
      return StyleSheet.flatten(box.props.style);
    };

    it('stretches the visible label over the whole sizing box and centres its text', async () => {
      await render(
        <Segmented options={compareOptions} value="samePosition" onChange={() => {}} compact />,
      );

      for (const label of ['vez anterior', 'mesma posição']) {
        const overlay = boxOf(label, 'visible');
        expect(overlay.position).toBe('absolute');
        for (const edge of [overlay.top, overlay.bottom, overlay.left, overlay.right]) {
          expect(edge).toBe(0);
        }
        // Stretched (the default), never centred by the parent: the text is a box as wide as the option.
        expect(overlay.alignItems).toBeUndefined();
        expect(overlay.justifyContent).toBe('center');
        expect(screen.getByText(label)).toHaveStyle({ textAlign: 'center' });
      }
    });

    it('gives the sizing box slack beyond the heavy label, taken from the option padding', async () => {
      await render(
        <Segmented options={compareOptions} value="previous" onChange={() => {}} compact />,
      );

      const option = StyleSheet.flatten(
        screen.getByRole('radio', { name: 'vez anterior' }).props.style,
      );
      for (const label of ['vez anterior', 'mesma posição']) {
        const sizing = boxOf(label, 'sizing');
        expect(sizing.paddingHorizontal).toBeGreaterThanOrEqual(1);
        // 9 dp each side of the label as before: the control is not wider than it was.
        expect((option.paddingHorizontal as number) + (sizing.paddingHorizontal as number)).toBe(9);
      }
    });
  });

  it('leaves the regular control as it was: one label per option', async () => {
    await render(<Segmented options={compareOptions} value="previous" onChange={() => {}} />);

    expect(drawingsOf('vez anterior')).toHaveLength(1);
    expect(screen.getByText('vez anterior')).not.toHaveProp('numberOfLines');
  });
});
