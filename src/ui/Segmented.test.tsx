import { fireEvent, render, screen } from '@testing-library/react-native';

import { Segmented } from './Segmented';

type Mode = 'interval' | 'weekdays';

const options: { value: Mode; label: string }[] = [
  { value: 'interval', label: 'Descanso em dias' },
  { value: 'weekdays', label: 'Dias da semana' },
];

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
