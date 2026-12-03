import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';

import { UNIT_TEXT_INSET, UNIT_WIDTH, ValueStepper } from './ValueStepper';

const noop = () => undefined;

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
  expect(screen.getByText('+2,5')).toBeOnTheScreen();
  expect(screen.getByText('−2,5')).toBeOnTheScreen();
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
  expect(screen.getByText('+10')).toBeOnTheScreen();
  expect(screen.getByText('−10')).toBeOnTheScreen();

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
  expect(screen.getByText('+1')).toBeOnTheScreen();
  expect(screen.getByText('−1')).toBeOnTheScreen();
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

it('keeps the stepper labels on the buttons and on the number', async () => {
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

it('draws the step buttons 56 by 56 at the edges of the row', async () => {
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
  for (const label of ['Diminuir carga', 'Aumentar carga']) {
    expect(screen.getByLabelText(label)).toHaveStyle({ width: 56, height: 56 });
  }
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

const timeProps = { stepGrams: 2500, editingText: null, onChange: noop, onPressValue: noop };

it('steps the time by 5 seconds within 1 and 5999', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(
    <ValueStepper mode="seconds" value={32} {...timeProps} onChange={onChange} />,
  );
  expect(screen.getByText('+5')).toBeOnTheScreen();
  expect(screen.getByText('−5')).toBeOnTheScreen();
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
  expect(within(screen.getByTestId('load-unit')).getByText('kg')).toHaveStyle({
    marginLeft: UNIT_TEXT_INSET,
  });
  // The selector's border plus its left padding put its text at the same inset.
  const selector = screen.getByLabelText('Medida desta série: repetições');
  const style = StyleSheet.flatten(selector.props.style);
  expect(style).toMatchObject({ borderWidth: 1, paddingLeft: 6 });
  expect(Number(style.borderWidth) + Number(style.paddingLeft)).toBe(UNIT_TEXT_INSET);
});
