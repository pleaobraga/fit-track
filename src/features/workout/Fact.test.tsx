import { fireEvent, render, screen } from '@testing-library/react-native';

import { Fact } from './Fact';

describe('Fact', () => {
  it('shows the label and the value, and is not a button without an action', async () => {
    await render(
      <Fact label="Dia" icon="calendar">
        sexta, 27/11
      </Fact>,
    );

    expect(screen.getByText('Dia')).toBeOnTheScreen();
    expect(screen.getByText('sexta, 27/11')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('is a touch target of at least 44 when it can be pressed', async () => {
    const onPress = jest.fn();
    await render(
      <Fact label="Horário" icon="clock" onPress={onPress}>
        18:05 – 18:41
      </Fact>,
    );

    const button = screen.getByRole('button', { name: /^Horário/ });
    expect(button).toHaveStyle({ minHeight: 44 });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
