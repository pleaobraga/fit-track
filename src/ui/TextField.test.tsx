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

it('limits the typed text to maxLength', async () => {
  await render(<TextField label="Nome" value="" onChangeText={() => {}} maxLength={20} />);
  expect(screen.getByLabelText('Nome').props.maxLength).toBe(20);
});

it('has no length limit unless one is given', async () => {
  await render(<TextField label="Nome" value="" onChangeText={() => {}} />);
  expect(screen.getByLabelText('Nome').props.maxLength).toBeUndefined();
});

describe('a field that grows (mockup 222 · option 1)', () => {
  it('grows with its text, closes the keyboard on Enter and drops line breaks', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Nome" value="" onChangeText={onChangeText} grows />);
    const input = screen.getByLabelText('Nome');
    expect(input).toHaveProp('multiline', true);
    expect(input).toHaveProp('submitBehavior', 'blurAndSubmit');
    await fireEvent.changeText(input, 'Ficha A\n');
    expect(onChangeText).toHaveBeenLastCalledWith('Ficha A');
    await fireEvent.changeText(input, 'Ficha\r\nA');
    expect(onChangeText).toHaveBeenLastCalledWith('FichaA');
  });

  it('stays one line and passes the text through without it', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Nome" value="" onChangeText={onChangeText} />);
    const input = screen.getByLabelText('Nome');
    expect(input.props.multiline).toBeFalsy();
    await fireEvent.changeText(input, 'Ficha A');
    expect(onChangeText).toHaveBeenLastCalledWith('Ficha A');
  });
});
