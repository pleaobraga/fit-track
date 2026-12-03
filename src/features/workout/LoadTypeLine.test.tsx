import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { LoadTypeLine } from './LoadTypeLine';

describe('LoadTypeLine', () => {
  it('says "cada lado" and the sum in the accent colour', async () => {
    await render(<LoadTypeLine loadType="per_side" loadGrams={20_000} onPress={jest.fn()} />);

    expect(screen.getByText('cada lado')).toBeOnTheScreen();
    expect(screen.getByText('40 kg')).toHaveStyle({ color: colors.accent });
    expect(screen.getByText('no total', { exact: false })).toBeOnTheScreen();
  });

  it('writes the sum with a decimal comma', async () => {
    await render(<LoadTypeLine loadType="per_side" loadGrams={31_250} onPress={jest.fn()} />);

    expect(screen.getByText('62,5 kg')).toBeOnTheScreen();
  });

  it('says only "peso total" for a total load', async () => {
    await render(<LoadTypeLine loadType="total" loadGrams={40_000} onPress={jest.fn()} />);

    expect(screen.getByText('peso total')).toBeOnTheScreen();
    expect(screen.queryByText('no total', { exact: false })).not.toBeOnTheScreen();
    expect(screen.queryByText('40 kg')).not.toBeOnTheScreen();
  });

  it('leaves the sum out while there is no load', async () => {
    await render(<LoadTypeLine loadType="per_side" loadGrams={null} onPress={jest.fn()} />);

    expect(screen.getByText('cada lado')).toBeOnTheScreen();
    expect(screen.queryByText('no total', { exact: false })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tipo de carga: cada lado' })).toBeOnTheScreen();
  });

  it('leaves the sum out for a load of zero', async () => {
    await render(<LoadTypeLine loadType="per_side" loadGrams={0} onPress={jest.fn()} />);

    expect(screen.getByText('cada lado')).toBeOnTheScreen();
    expect(screen.queryByText('no total', { exact: false })).not.toBeOnTheScreen();
    expect(screen.queryByText('0 kg')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tipo de carga: cada lado' })).toBeOnTheScreen();
  });

  it('shows the sum from any load above zero', async () => {
    await render(<LoadTypeLine loadType="per_side" loadGrams={100} onPress={jest.fn()} />);

    expect(screen.getByText('0,2 kg')).toHaveStyle({ color: colors.accent });
    expect(screen.getByText('no total', { exact: false })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Tipo de carga: cada lado, 0,2 kg no total' }),
    ).toBeOnTheScreen();
  });

  it('does not cap the sum of the largest load', async () => {
    await render(<LoadTypeLine loadType="per_side" loadGrams={999_900} onPress={jest.fn()} />);

    expect(screen.getByText('1999,8 kg')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Tipo de carga: cada lado, 1999,8 kg no total' }),
    ).toBeOnTheScreen();
  });

  it('is a button that says the type and the sum', async () => {
    const onPress = jest.fn();
    const { rerender } = await render(
      <LoadTypeLine loadType="per_side" loadGrams={20_000} onPress={onPress} />,
    );

    const button = screen.getByRole('button', { name: 'Tipo de carga: cada lado, 40 kg no total' });
    expect(button).toHaveStyle({ borderWidth: 1, borderColor: colors.line3, paddingLeft: 8 });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(<LoadTypeLine loadType="total" loadGrams={20_000} onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Tipo de carga: peso total' })).toBeOnTheScreen();
  });

  it('puts the selector centred and the sum on a line of its own under it', async () => {
    await render(<LoadTypeLine loadType="per_side" loadGrams={102_500} onPress={jest.fn()} />);

    // A column, centred: the sum is not beside the selector, whatever the room.
    expect(screen.getByTestId('load-type-line')).toHaveStyle({
      flexDirection: 'column',
      alignItems: 'center',
    });
    const sum = screen.getByTestId('load-type-sum');
    expect(within(sum).getByText('205 kg')).toHaveStyle({ color: colors.accent });
    expect(sum).toHaveTextContent('205 kg no total');
    const parts = screen
      .getByTestId('load-type-line')
      .children.map((child) => (typeof child === 'string' ? child : child.props.testID));
    expect(parts[parts.length - 1]).toBe('load-type-sum');
  });

  it('has no sum line under "peso total"', async () => {
    await render(<LoadTypeLine loadType="total" loadGrams={102_500} onPress={jest.fn()} />);
    expect(screen.queryByTestId('load-type-sum')).toBeNull();
  });
});
