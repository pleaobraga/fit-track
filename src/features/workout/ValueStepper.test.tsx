import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import { measureLoadLine } from '@/testing/loadLineLayout';
import { colors } from '@/theme/tokens';

import { UNIT_TEXT_INSET, UNIT_WIDTH, ValueStepper } from './ValueStepper';

const noop = () => undefined;
const timeProps = { stepGrams: 2500, editingText: null, onChange: noop, onPressValue: noop };

it('steps the load by the configured step and writes it on the buttons', async () => {
  const onChange = jest.fn();
  await render(
    <ValueStepper
      mode="load"
      value={65000}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  expect(screen.queryByText('+2,5')).toBeNull();
  expect(screen.queryByText('−2,5')).toBeNull();
  expect(screen.getByText('65')).toBeOnTheScreen();
  expect(screen.getByText('kg')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Aumentar carga'));
  expect(onChange).toHaveBeenLastCalledWith(67500);
  await fireEvent.press(screen.getByLabelText('Diminuir carga'));
  expect(onChange).toHaveBeenLastCalledWith(62500);
});

it('starts from the step when the load is empty, and never goes below zero', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(
    <ValueStepper
      mode="load"
      value={null}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Aumentar carga'));
  expect(onChange).toHaveBeenLastCalledWith(2500);
  await fireEvent.press(screen.getByLabelText('Diminuir carga'));
  expect(onChange).toHaveBeenLastCalledWith(0);

  await rerender(
    <ValueStepper
      mode="load"
      value={1000}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Diminuir carga'));
  expect(onChange).toHaveBeenLastCalledWith(0);

  onChange.mockClear();
  await rerender(
    <ValueStepper
      mode="load"
      value={0}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Diminuir carga'));
  expect(onChange).not.toHaveBeenCalled();
});

it('steps the load by 10 kg within 0 and 999,9 kg', async () => {
  const onChange = jest.fn();
  const stepper = (value: number | null) => (
    <ValueStepper
      mode="load"
      value={value}
      stepGrams={10000}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />
  );
  const { rerender } = await render(stepper(65000));
  await fireEvent.press(screen.getByLabelText('Aumentar carga'));
  expect(onChange).toHaveBeenLastCalledWith(75000);
  await fireEvent.press(screen.getByLabelText('Diminuir carga'));
  expect(onChange).toHaveBeenLastCalledWith(55000);

  await rerender(stepper(5000));
  await fireEvent.press(screen.getByLabelText('Diminuir carga'));
  expect(onChange).toHaveBeenLastCalledWith(0);

  await rerender(stepper(995000));
  await fireEvent.press(screen.getByLabelText('Aumentar carga'));
  expect(onChange).toHaveBeenLastCalledWith(999900);

  await rerender(stepper(null));
  await fireEvent.press(screen.getByLabelText('Aumentar carga'));
  expect(onChange).toHaveBeenLastCalledWith(10000);
});

it('stops the load at 999,9 kg', async () => {
  const onChange = jest.fn();
  await render(
    <ValueStepper
      mode="load"
      value={999000}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Aumentar carga'));
  expect(onChange).toHaveBeenLastCalledWith(999900);
});

it('keeps reps between 1 and 999', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(
    <ValueStepper
      mode="reps"
      value={10}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  expect(screen.getByText('reps')).toBeOnTheScreen();
  expect(screen.getByText('10')).toHaveStyle({ color: colors.reps });
  await fireEvent.press(screen.getByLabelText('Aumentar repetições'));
  expect(onChange).toHaveBeenLastCalledWith(11);
  await fireEvent.press(screen.getByLabelText('Diminuir repetições'));
  expect(onChange).toHaveBeenLastCalledWith(9);

  onChange.mockClear();
  await rerender(
    <ValueStepper
      mode="reps"
      value={1}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Diminuir repetições'));
  expect(onChange).not.toHaveBeenCalled();

  await rerender(
    <ValueStepper
      mode="reps"
      value={999}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Aumentar repetições'));
  expect(onChange).not.toHaveBeenCalled();

  await rerender(
    <ValueStepper
      mode="reps"
      value={null}
      stepGrams={2500}
      editingText={null}
      onChange={onChange}
      onPressValue={noop}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Aumentar repetições'));
  expect(onChange).toHaveBeenLastCalledWith(1);
  await fireEvent.press(screen.getByLabelText('Diminuir repetições'));
  expect(onChange).toHaveBeenLastCalledWith(1);
});

it('tells the value to screen readers and opens the number pad when it is pressed', async () => {
  const onPressValue = jest.fn();
  const { rerender } = await render(
    <ValueStepper
      mode="load"
      value={65000}
      stepGrams={2500}
      editingText={null}
      onChange={noop}
      onPressValue={onPressValue}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Carga, 65 kg, toque para digitar'));
  expect(onPressValue).toHaveBeenCalledTimes(1);

  await rerender(
    <ValueStepper
      mode="reps"
      value={10}
      stepGrams={2500}
      editingText={null}
      onChange={noop}
      onPressValue={onPressValue}
    />,
  );
  expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toBeOnTheScreen();
});

it('shows the text being typed instead of the value', async () => {
  await render(
    <ValueStepper
      mode="load"
      value={65000}
      stepGrams={2500}
      editingText="67,"
      onChange={noop}
      onPressValue={noop}
    />,
  );
  expect(screen.getByText('67,')).toBeOnTheScreen();
  expect(screen.queryByText('65')).toBeNull();
  expect(screen.getByText('kg')).toBeOnTheScreen();
});

it('keeps the stepper labels on the halves of the block and on the number', async () => {
  const { rerender } = await render(
    <ValueStepper
      mode="load"
      value={62500}
      stepGrams={2500}
      editingText={null}
      onChange={noop}
      onPressValue={noop}
    />,
  );
  expect(screen.getByLabelText('Diminuir carga')).toBeOnTheScreen();
  expect(screen.getByLabelText('Aumentar carga')).toBeOnTheScreen();
  expect(screen.getByLabelText('Carga, 62,5 kg, toque para digitar')).toBeOnTheScreen();

  await rerender(
    <ValueStepper
      mode="reps"
      value={10}
      stepGrams={2500}
      editingText={null}
      onChange={noop}
      onPressValue={noop}
    />,
  );
  expect(screen.getByLabelText('Diminuir repetições')).toBeOnTheScreen();
  expect(screen.getByLabelText('Aumentar repetições')).toBeOnTheScreen();
  expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toBeOnTheScreen();
});

it('draws the steps as one grey block of "+" over "−", each half 56 by 48, at the right edge', async () => {
  await render(
    <ValueStepper
      mode="load"
      value={62500}
      stepGrams={2500}
      editingText={null}
      onChange={noop}
      onPressValue={noop}
    />,
  );
  const block = screen.getByTestId('load-steps');
  expect(block).toHaveStyle({ width: 56, backgroundColor: colors.surface2, overflow: 'hidden' });
  for (const label of ['Diminuir carga', 'Aumentar carga']) {
    expect(screen.getByLabelText(label)).toHaveStyle({ width: 56, height: 48 });
  }
  // "+" on top, "−" below, with a thin line between them and no step number.
  const halves = within(block).getAllByRole('button');
  expect(halves.map((half) => half.props.accessibilityLabel)).toEqual([
    'Aumentar carga',
    'Diminuir carga',
  ]);
  const [increase, decrease] = halves;
  expect(within(screen.getByLabelText('Aumentar carga')).getByText('+')).toHaveStyle({
    color: colors.accent,
  });
  expect(within(screen.getByLabelText('Diminuir carga')).getByText('−')).toHaveStyle({
    color: colors.accent,
  });
  expect(increase).toBe(screen.getByLabelText('Aumentar carga'));
  expect(decrease).toBe(screen.getByLabelText('Diminuir carga'));
  expect(screen.getByTestId('load-steps-line')).toHaveStyle({
    height: 1,
    backgroundColor: colors.line3,
    marginHorizontal: 10,
  });
});

it('disables "+" at the top limit and "−" at the bottom limit, and nothing else', async () => {
  const { rerender } = await render(<ValueStepper mode="reps" value={999} {...timeProps} />);
  expect(screen.getByLabelText('Aumentar repetições')).toBeDisabled();
  expect(screen.getByLabelText('Diminuir repetições')).toBeEnabled();
  await rerender(<ValueStepper mode="reps" value={1} {...timeProps} />);
  expect(screen.getByLabelText('Aumentar repetições')).toBeEnabled();
  expect(screen.getByLabelText('Diminuir repetições')).toBeDisabled();
});

it('draws the unit in its own fixed-width column right after the number', async () => {
  await render(
    <>
      <ValueStepper
        mode="load"
        value={137500}
        stepGrams={2500}
        editingText={null}
        onChange={noop}
        onPressValue={noop}
      />
      <ValueStepper
        mode="reps"
        value={999}
        stepGrams={2500}
        editingText={null}
        onChange={noop}
        onPressValue={noop}
      />
    </>,
  );
  // Same column width in both rows, so "kg" and "reps" start at the same x.
  expect(screen.getByTestId('load-unit')).toHaveStyle({ width: UNIT_WIDTH });
  expect(screen.getByTestId('reps-unit')).toHaveStyle({ width: UNIT_WIDTH });
  expect(screen.getByTestId('load-unit')).toHaveTextContent('kg');
  expect(screen.getByTestId('reps-unit')).toHaveTextContent('reps');
  // The number sits in the column before it, flush to the right, so its digits end at the axis.
  expect(screen.getByTestId('load-number')).toHaveStyle({ alignItems: 'flex-end' });
  expect(screen.getByTestId('reps-number')).toHaveStyle({ alignItems: 'flex-end' });
});

it('keeps a 3-digit load and 999 reps on one line', async () => {
  const { rerender } = await render(
    <ValueStepper
      mode="load"
      value={137500}
      stepGrams={2500}
      editingText={null}
      onChange={noop}
      onPressValue={noop}
    />,
  );
  const load = screen.getByText('137,5');
  expect(load).toHaveProp('numberOfLines', 1);
  expect(load).toHaveProp('adjustsFontSizeToFit', true);
  expect(load).toHaveProp('minimumFontScale', 0.8);

  await rerender(
    <ValueStepper
      mode="reps"
      value={999}
      stepGrams={2500}
      editingText={null}
      onChange={noop}
      onPressValue={noop}
    />,
  );
  const reps = screen.getByText('999');
  expect(reps).toHaveProp('numberOfLines', 1);
  expect(reps).toHaveProp('adjustsFontSizeToFit', true);
});

it('steps the time by 5 seconds within 1 and 5999', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(
    <ValueStepper mode="seconds" value={32} {...timeProps} onChange={onChange} />,
  );
  expect(screen.getByText('0:32')).toHaveStyle({ color: colors.text });
  expect(screen.getByText('min')).toBeOnTheScreen();
  expect(screen.queryByText('s')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Aumentar tempo'));
  expect(onChange).toHaveBeenLastCalledWith(37);
  await fireEvent.press(screen.getByLabelText('Diminuir tempo'));
  expect(onChange).toHaveBeenLastCalledWith(27);

  await rerender(<ValueStepper mode="seconds" value={3} {...timeProps} onChange={onChange} />);
  await fireEvent.press(screen.getByLabelText('Diminuir tempo'));
  expect(onChange).toHaveBeenLastCalledWith(1);

  onChange.mockClear();
  await rerender(<ValueStepper mode="seconds" value={1} {...timeProps} onChange={onChange} />);
  await fireEvent.press(screen.getByLabelText('Diminuir tempo'));
  expect(onChange).not.toHaveBeenCalled();

  await rerender(<ValueStepper mode="seconds" value={5997} {...timeProps} onChange={onChange} />);
  await fireEvent.press(screen.getByLabelText('Aumentar tempo'));
  expect(onChange).toHaveBeenLastCalledWith(5999);

  onChange.mockClear();
  await rerender(<ValueStepper mode="seconds" value={5999} {...timeProps} onChange={onChange} />);
  await fireEvent.press(screen.getByLabelText('Aumentar tempo'));
  expect(onChange).not.toHaveBeenCalled();

  await rerender(<ValueStepper mode="seconds" value={null} {...timeProps} onChange={onChange} />);
  await fireEvent.press(screen.getByLabelText('Aumentar tempo'));
  expect(onChange).toHaveBeenLastCalledWith(5);
  await fireEvent.press(screen.getByLabelText('Diminuir tempo'));
  expect(onChange).toHaveBeenLastCalledWith(1);
});

it('tells the time to screen readers and opens the number pad when it is pressed', async () => {
  const onPressValue = jest.fn();
  const { rerender } = await render(
    <ValueStepper mode="seconds" value={70} {...timeProps} onPressValue={onPressValue} />,
  );
  await fireEvent.press(screen.getByLabelText('Tempo, 1 min 10 s, toque para digitar'));
  expect(onPressValue).toHaveBeenCalledTimes(1);

  await rerender(<ValueStepper mode="seconds" value={null} {...timeProps} />);
  expect(screen.getByLabelText('Tempo, sem valor, toque para digitar')).toBeOnTheScreen();
  expect(screen.getByText('–')).toBeOnTheScreen();
});

it('shows the time as the stopwatch does, in minutes and two-digit seconds', async () => {
  const { rerender } = await render(<ValueStepper mode="seconds" value={62} {...timeProps} />);
  expect(screen.getByText('1:02')).toBeOnTheScreen();
  expect(screen.queryByText('62')).toBeNull();
  await rerender(<ValueStepper mode="seconds" value={45} {...timeProps} />);
  expect(screen.getByText('0:45')).toBeOnTheScreen();
  await rerender(<ValueStepper mode="seconds" value={754} {...timeProps} />);
  expect(screen.getByText('12:34')).toBeOnTheScreen();
  expect(screen.getByText('12:34')).toHaveProp('adjustsFontSizeToFit', true);
  // The words a screen reader hears are the same as before.
  expect(screen.getByLabelText('Tempo, 12 min 34 s, toque para digitar')).toBeOnTheScreen();
});

it('steps the clock by 5 seconds across the minute', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(
    <ValueStepper mode="seconds" value={62} {...timeProps} onChange={onChange} />,
  );
  await fireEvent.press(screen.getByLabelText('Aumentar tempo'));
  expect(onChange).toHaveBeenLastCalledWith(67);
  await rerender(<ValueStepper mode="seconds" value={58} {...timeProps} onChange={onChange} />);
  await fireEvent.press(screen.getByLabelText('Aumentar tempo'));
  expect(onChange).toHaveBeenLastCalledWith(63);
  expect(screen.getByText('0:58')).toBeOnTheScreen();
});

it('shows the digits being typed on a time as a clock filling from the right', async () => {
  const { rerender } = await render(
    <ValueStepper mode="seconds" value={32} {...timeProps} editingText="1" />,
  );
  expect(screen.getByText('0:01')).toBeOnTheScreen();
  expect(screen.queryByText('0:32')).toBeNull();
  await rerender(<ValueStepper mode="seconds" value={32} {...timeProps} editingText="10" />);
  expect(screen.getByText('0:10')).toBeOnTheScreen();
  await rerender(<ValueStepper mode="seconds" value={32} {...timeProps} editingText="102" />);
  expect(screen.getByText('1:02')).toBeOnTheScreen();
  await rerender(<ValueStepper mode="seconds" value={32} {...timeProps} editingText="1234" />);
  expect(screen.getByText('12:34')).toBeOnTheScreen();
  // Nothing typed yet: the field is empty, not "0:00".
  await rerender(<ValueStepper mode="seconds" value={32} {...timeProps} editingText="" />);
  expect(screen.queryByText('0:00')).toBeNull();
  expect(screen.queryByText('0:32')).toBeNull();
});

it('does not turn a load or repetitions typed on the pad into a clock', async () => {
  const { rerender } = await render(
    <ValueStepper mode="reps" value={10} {...timeProps} editingText="102" />,
  );
  expect(screen.getByText('102')).toBeOnTheScreen();
  await rerender(<ValueStepper mode="load" value={0} {...timeProps} editingText="102" />);
  expect(screen.getByText('102')).toBeOnTheScreen();
});

it('opens the measure from the unit when it is a selector', async () => {
  const onPressUnit = jest.fn();
  const onPressValue = jest.fn();
  const { rerender } = await render(
    <ValueStepper
      mode="reps"
      value={10}
      {...timeProps}
      onPressValue={onPressValue}
      onPressUnit={onPressUnit}
    />,
  );
  const unit = screen.getByLabelText('Medida desta série: repetições');
  expect(within(unit).getByText('reps')).toBeOnTheScreen();
  await fireEvent.press(unit);
  expect(onPressUnit).toHaveBeenCalledTimes(1);
  expect(onPressValue).not.toHaveBeenCalled();
  // The number still opens the pad.
  await fireEvent.press(screen.getByLabelText('Repetições, 10, toque para digitar'));
  expect(onPressValue).toHaveBeenCalledTimes(1);

  await rerender(
    <ValueStepper mode="seconds" value={32} {...timeProps} onPressUnit={onPressUnit} />,
  );
  const timeUnit = screen.getByLabelText('Medida desta série: tempo');
  expect(within(timeUnit).getByText('min')).toBeOnTheScreen();
  expect(within(timeUnit).queryByText('s')).toBeNull();
  await fireEvent.press(timeUnit);
  expect(onPressUnit).toHaveBeenCalledTimes(2);
});

it('gives the unit selector room to be touched beyond its small box', async () => {
  await render(<ValueStepper mode="seconds" value={32} {...timeProps} onPressUnit={noop} />);
  const slop = screen.getByLabelText('Medida desta série: tempo').props.hitSlop as number;
  expect(slop).toBeGreaterThanOrEqual(8);
  expect(slop).toBeLessThanOrEqual(10);
});

it('keeps the unit as plain text while the pad is open on the field, selector or not', async () => {
  const { rerender } = await render(
    <ValueStepper mode="seconds" value={32} {...timeProps} editingText="4" onPressUnit={noop} />,
  );
  expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
  expect(within(screen.getByTestId('seconds-unit')).getByText('min')).toBeOnTheScreen();

  await rerender(
    <ValueStepper mode="reps" value={10} {...timeProps} editingText="1" onPressUnit={noop} />,
  );
  expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
  expect(within(screen.getByTestId('reps-unit')).getByText('reps')).toBeOnTheScreen();
});

it('keeps the unit as plain text without a selector', async () => {
  await render(<ValueStepper mode="seconds" value={32} {...timeProps} />);
  expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
});

it('keeps the digits of every row on one axis, with or without the selector', async () => {
  await render(
    <>
      <ValueStepper mode="load" value={137500} {...timeProps} />
      <ValueStepper mode="reps" value={15} {...timeProps} onPressUnit={noop} />
      <ValueStepper mode="seconds" value={32} {...timeProps} onPressUnit={noop} />
    </>,
  );
  for (const id of ['load', 'reps', 'seconds']) {
    expect(screen.getByTestId(`${id}-unit`)).toHaveStyle({ width: UNIT_WIDTH });
    expect(screen.getByTestId(`${id}-number`)).toHaveStyle({ alignItems: 'flex-end' });
  }
});

it('centres the number and the unit on the height of the step buttons', async () => {
  await render(
    <>
      <ValueStepper
        mode="load"
        value={65000}
        stepGrams={2500}
        editingText={null}
        onChange={noop}
        onPressValue={noop}
      />
      <ValueStepper
        mode="reps"
        value={10}
        stepGrams={2500}
        editingText={null}
        onChange={noop}
        onPressValue={noop}
        onPressUnit={noop}
      />
    </>,
  );
  // "load" has no selector (the value box is the button of the number); "reps" has one (a View).
  expect(screen.getByTestId('load-value')).toHaveStyle({ alignItems: 'center' });
  expect(screen.getByTestId('reps-value')).toHaveStyle({ alignItems: 'center' });
  // The button of the number inside the selector row centres as well.
  expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toHaveStyle({
    alignItems: 'center',
  });
  // The unit column centres what it holds, and the selector does not stick to the top.
  expect(screen.getByTestId('reps-unit')).toHaveStyle({ justifyContent: 'center' });
  expect(screen.getByTestId('load-unit')).toHaveStyle({ justifyContent: 'center' });
  const selector = screen.getByLabelText('Medida desta série: repetições');
  expect(StyleSheet.flatten(selector.props.style)).not.toHaveProperty('alignSelf');
});

it('starts the text of a plain unit and of the unit selector at the same x', async () => {
  await render(
    <>
      <ValueStepper
        mode="load"
        value={65000}
        stepGrams={2500}
        editingText={null}
        onChange={noop}
        onPressValue={noop}
      />
      <ValueStepper
        mode="reps"
        value={10}
        stepGrams={2500}
        editingText={null}
        onChange={noop}
        onPressValue={noop}
        onPressUnit={noop}
      />
    </>,
  );
  expect(screen.getByTestId('load-unit-text')).toHaveStyle({ marginLeft: UNIT_TEXT_INSET });
  expect(within(screen.getByTestId('load-unit-text')).getByText('kg')).toBeOnTheScreen();
  // The selector's border plus its left padding put its text at the same inset.
  const selector = screen.getByLabelText('Medida desta série: repetições');
  const style = StyleSheet.flatten(selector.props.style);
  expect(style).toMatchObject({ borderWidth: 1, paddingLeft: 6 });
  expect(Number(style.borderWidth) + Number(style.paddingLeft)).toBe(UNIT_TEXT_INSET);
});

describe('the difference to last time', () => {
  const up: ValueDiff = {
    field: 'load',
    direction: 'up',
    text: '1 kg',
    spoken: '1 kg a mais',
  };
  const down: ValueDiff = {
    field: 'load',
    direction: 'down',
    text: '2,5 kg',
    spoken: '2,5 kg a menos',
  };

  it('shows a green triangle and the amount just left of the number', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} diff={up} />);
    const diff = screen.getByTestId('load-diff');
    expect(within(diff).getByTestId('diff-up')).toHaveStyle({ borderBottomColor: colors.up });
    expect(within(diff).getByText('1 kg')).toHaveStyle({ color: colors.up });
    // On the number's own line, with a margin of 12 before it, and before it in the row.
    expect(diff).toHaveStyle({ flexDirection: 'row', marginRight: 12 });
    const content = screen.getByTestId('load-content');
    expect(content).toHaveStyle({ flexDirection: 'row', alignItems: 'center' });
    expect(
      content.children.map((child) => (typeof child === 'string' ? child : child.props.testID)),
    ).toEqual(['load-diff', 'load-digits']);
  });

  it('shows a red triangle for a value that went down', async () => {
    await render(<ValueStepper mode="load" value={100000} {...timeProps} diff={down} />);
    const diff = screen.getByTestId('load-diff');
    expect(within(diff).getByTestId('diff-down')).toHaveStyle({ borderTopColor: colors.danger });
    expect(within(diff).getByText('2,5 kg')).toHaveStyle({ color: colors.danger });
  });

  it('shows nothing when there is no difference', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} diff={null} />);
    expect(screen.queryByTestId('load-diff')).toBeNull();
    expect(screen.queryByTestId('diff-up')).toBeNull();
    expect(screen.queryByTestId('diff-down')).toBeNull();
  });

  it('shows nothing when no difference is given at all', async () => {
    await render(<ValueStepper mode="reps" value={10} {...timeProps} />);
    expect(screen.queryByTestId('reps-diff')).toBeNull();
  });

  it('tells the difference to screen readers in the label of the value, and nowhere else', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} diff={up} />);
    expect(
      screen.getByLabelText('Carga, 14 kg, 1 kg a mais que na última vez, toque para digitar'),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Carga, 14 kg, toque para digitar')).toBeNull();
  });

  it('says "a menos" for a drop, for reps and for time', async () => {
    const reps: ValueDiff = {
      field: 'reps',
      direction: 'down',
      text: '1 rep',
      spoken: '1 repetição a menos',
    };
    const seconds: ValueDiff = {
      field: 'seconds',
      direction: 'up',
      text: '0:05',
      spoken: '5 segundos a mais',
    };
    const { rerender } = await render(
      <ValueStepper mode="reps" value={9} {...timeProps} onPressUnit={noop} diff={reps} />,
    );
    expect(
      screen.getByLabelText(
        'Repetições, 9, 1 repetição a menos que na última vez, toque para digitar',
      ),
    ).toBeOnTheScreen();
    await rerender(
      <ValueStepper mode="seconds" value={65} {...timeProps} onPressUnit={noop} diff={seconds} />,
    );
    expect(
      screen.getByLabelText(
        'Tempo, 1 min 5 s, 5 segundos a mais que na última vez, toque para digitar',
      ),
    ).toBeOnTheScreen();
    expect(within(screen.getByTestId('seconds-diff')).getByText('0:05')).toBeOnTheScreen();
  });

  it('keeps the difference at its drawn size when the system font grows', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} diff={up} />);
    expect(within(screen.getByTestId('load-diff')).getByText('1 kg')).toHaveProp(
      'maxFontSizeMultiplier',
      1,
    );
  });

  it('keeps the unit column where it is, whatever the difference', async () => {
    await render(<ValueStepper mode="reps" value={10} {...timeProps} diff={up} />);
    expect(screen.getByTestId('reps-unit')).toHaveStyle({ width: UNIT_WIDTH });
    // The difference hangs from the number: it does not narrow the unit column or the number box.
    expect(screen.getByTestId('reps-number')).toHaveStyle({ flex: 1, alignItems: 'flex-end' });
    expect(screen.getByTestId('reps-diff')).toHaveStyle({ flexShrink: 0 });
  });

  it('is kept while the pad is open on the field', async () => {
    await render(
      <ValueStepper mode="load" value={14000} {...timeProps} editingText="15" diff={up} />,
    );
    expect(screen.getByTestId('load-diff')).toBeOnTheScreen();
    expect(screen.getByText('15')).toBeOnTheScreen();
  });
});

describe('the line under the load', () => {
  const line = <Text>linha</Text>;
  const layout = (width: number, height = 20, x = 0) => ({
    nativeEvent: { layout: { x, y: 0, width, height } },
  });
  const measure = measureLoadLine;

  it('sits under the value, inside the group the step block centres on', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} under={line} />);
    await measure(34, 100);
    expect(screen.getByText('linha')).toBeOnTheScreen();
    const group = screen.getByTestId('load-group');
    expect(within(group).getByTestId('load-value')).toBeOnTheScreen();
    expect(within(group).getByTestId('load-line')).toBeOnTheScreen();
    // The step block is outside the group and centred on it by the row.
    expect(within(group).queryByTestId('load-steps')).toBeNull();
    expect(screen.getByTestId('load-row')).toHaveStyle({ alignItems: 'center' });
  });

  it('puts a narrow number’s line against the end of "kg"', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} under={line} />);
    await measure(34, 100);
    // The centred line would end at 193; "kg" ends at 160 + 12 + 19 = 191, so it ends there.
    expect(screen.getByTestId('load-line')).toHaveStyle({ transform: [{ translateX: 91 }] });
  });

  it('centres a wide number’s line under it', async () => {
    await render(<ValueStepper mode="load" value={102500} {...timeProps} under={line} />);
    await measure(85, 80);
    expect(screen.getByTestId('load-line')).toHaveStyle({ transform: [{ translateX: 77.5 }] });
  });

  it('moves with the number as it changes width', async () => {
    await render(<ValueStepper mode="load" value={102500} {...timeProps} under={line} />);
    await measure(85, 80);
    await fireEvent(screen.getByTestId('load-digits'), 'layout', layout(34, 54));
    expect(screen.getByTestId('load-line')).toHaveStyle({ transform: [{ translateX: 103 }] });
  });

  it('places the line by a translation, never by a margin that would change its width', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} under={line} />);
    await measure(34, 100);
    const style = StyleSheet.flatten(screen.getByTestId('load-line').props.style);
    expect(style).not.toHaveProperty('marginLeft');
    expect(style).not.toHaveProperty('left');
    expect(style).not.toHaveProperty('paddingLeft');
    expect(style.transform).toEqual([{ translateX: 91 }]);
    // A wider line, measured after the move, is placed again without any margin appearing.
    await fireEvent(screen.getByTestId('load-line'), 'layout', layout(150));
    const wider = StyleSheet.flatten(screen.getByTestId('load-line').props.style);
    expect(wider).not.toHaveProperty('marginLeft');
    expect(wider.transform).toEqual([{ translateX: 41 }]);
  });

  it('keeps the right edge of the line inside the end of "kg", so it never reaches the step block', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} under={line} />);
    for (const [numberWidth, lineWidth] of [
      [34, 100],
      [34, 191],
      [85, 80],
      [85, 150],
    ] as const) {
      await measure(numberWidth, lineWidth);
      const style = StyleSheet.flatten(screen.getByTestId('load-line').props.style);
      const [move] = style.transform as [{ translateX: number }];
      expect(move.translateX).toBeGreaterThanOrEqual(0);
      expect(move.translateX + lineWidth).toBeLessThanOrEqual(191);
    }
  });

  it('hides the line from the eye and the screen reader until it is measured', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} under={line} />);
    const hiddenLine = screen.getByTestId('load-line', { includeHiddenElements: true });
    expect(screen.queryByText('linha')).toBeNull();
    expect(hiddenLine).toHaveStyle({ opacity: 0 });
    expect(hiddenLine.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(hiddenLine.props.accessibilityElementsHidden).toBe(true);

    await measure(34, 100);
    const shown = screen.getByTestId('load-line');
    expect(StyleSheet.flatten(shown.props.style)).not.toHaveProperty('opacity');
    expect(shown.props.importantForAccessibility).toBe('auto');
    expect(shown.props.accessibilityElementsHidden).toBe(false);
  });

  it('never lets the line grow past the end of "kg"', async () => {
    await render(<ValueStepper mode="load" value={14000} {...timeProps} under={line} />);
    await measure(34, 100);
    expect(screen.getByTestId('load-line')).toHaveStyle({ maxWidth: 191 });
  });

  it('is not drawn under reps or time', async () => {
    await render(<ValueStepper mode="reps" value={10} {...timeProps} />);
    expect(screen.queryByTestId('reps-line')).toBeNull();
  });
});
