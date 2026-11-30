import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from './TextField';

it('shows the error text', async () => {
  await render(<TextField label="Nome" value="" onChangeText={() => {}} error="Informe o nome" />);
  expect(screen.getByText('Informe o nome')).toBeOnTheScreen();
});

it('does not show an error when none is given', async () => {
  await render(<TextField label="Nome" value="" onChangeText={() => {}} />);
  expect(screen.queryByText('Informe o nome')).not.toBeOnTheScreen();
});

it('reports typed text', async () => {
  const onChangeText = jest.fn();
  await render(<TextField label="Nome" value="" onChangeText={onChangeText} />);
  await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ficha A');
  expect(onChangeText).toHaveBeenCalledWith('Ficha A');
});
