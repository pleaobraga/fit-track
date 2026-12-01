import { fireEvent, render, screen } from '@testing-library/react-native';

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
