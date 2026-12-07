import { fireEvent, render, screen } from '@testing-library/react-native';

import { NumberPad } from './NumberPad';

it('sends each key, hides the comma for reps, and disables OK when it cannot confirm', async () => {
  const onKey = jest.fn();
  const onConfirm = jest.fn();
  const { rerender } = await render(
    <NumberPad mode="load" canConfirm onKey={onKey} onConfirm={onConfirm} />,
  );

  for (const digit of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']) {
    await fireEvent.press(screen.getByLabelText(digit));
    expect(onKey).toHaveBeenLastCalledWith(digit);
  }
  await fireEvent.press(screen.getByLabelText('Vírgula'));
  expect(onKey).toHaveBeenLastCalledWith(',');
  await fireEvent.press(screen.getByLabelText('Apagar'));
  expect(onKey).toHaveBeenLastCalledWith('backspace');
  await fireEvent.press(screen.getByLabelText('OK'));
  expect(onConfirm).toHaveBeenCalledTimes(1);

  await rerender(<NumberPad mode="reps" canConfirm={false} onKey={onKey} onConfirm={onConfirm} />);
  expect(screen.queryByLabelText('Vírgula')).toBeNull();
  await fireEvent.press(screen.getByLabelText('OK'));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('OK')).toBeDisabled();
});

it('shows no comma key for seconds', async () => {
  await render(<NumberPad mode="seconds" canConfirm onKey={jest.fn()} onConfirm={jest.fn()} />);
  expect(screen.queryByLabelText('Vírgula')).toBeNull();
  expect(screen.getByLabelText('9')).toBeOnTheScreen();
  expect(screen.getByLabelText('OK')).toBeOnTheScreen();
});

it('draws keys 48 dp high (validation point F)', async () => {
  await render(<NumberPad mode="load" canConfirm onKey={jest.fn()} onConfirm={jest.fn()} />);
  expect(screen.getByLabelText('7')).toHaveStyle({ height: 48 });
});
