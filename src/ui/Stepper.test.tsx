import { fireEvent, render, screen } from '@testing-library/react-native';

import { Stepper } from './Stepper';

const format = (n: number) => `${n} dias`;

it('steps by one and shows the formatted value', async () => {
  const onChange = jest.fn();
  await render(<Stepper value={3} onChange={onChange} min={1} max={10} format={format} />);
  expect(screen.getByText('3 dias')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Aumentar'));
  expect(onChange).toHaveBeenLastCalledWith(4);
  await fireEvent.press(screen.getByLabelText('Diminuir'));
  expect(onChange).toHaveBeenLastCalledWith(2);
});

it('does not go below min or above max', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(
    <Stepper value={1} onChange={onChange} min={1} max={5} format={format} />,
  );
  await fireEvent.press(screen.getByLabelText('Diminuir'));
  expect(onChange).not.toHaveBeenCalled();
  await rerender(<Stepper value={5} onChange={onChange} min={1} max={5} format={format} />);
  await fireEvent.press(screen.getByLabelText('Aumentar'));
  expect(onChange).not.toHaveBeenCalled();
});

it('shows the caption under the value', async () => {
  await render(
    <Stepper value={3} onChange={jest.fn()} min={0} max={30} format={format} caption="legenda" />,
  );
  expect(screen.getByText('legenda')).toBeOnTheScreen();
});
