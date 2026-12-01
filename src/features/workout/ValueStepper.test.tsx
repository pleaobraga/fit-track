import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { ValueStepper } from './ValueStepper';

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
