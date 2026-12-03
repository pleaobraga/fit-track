import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import { colors } from '@/theme/tokens';

import { SetValue } from './SetValue';

const noop = () => undefined;

describe('SetValue: the number of the card', () => {
  it('shows the load with "kg" and tells it to screen readers, opening the edit screen on a press', async () => {
    const onPressValue = jest.fn();
    await render(<SetValue mode="load" value={65000} onPressValue={onPressValue} />);

    expect(screen.getByText('65')).toBeOnTheScreen();
    expect(screen.getByText('kg')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Carga, 65 kg, toque para digitar'));
    expect(onPressValue).toHaveBeenCalledTimes(1);
  });

  it('has no step buttons: the numbers are changed on the edit screen', async () => {
    const { rerender } = await render(<SetValue mode="load" value={65000} onPressValue={noop} />);
    expect(screen.queryByLabelText(/^(Aumentar|Diminuir)/)).toBeNull();
    expect(screen.queryByText('+')).toBeNull();
    expect(screen.queryByText('−')).toBeNull();
    await rerender(<SetValue mode="reps" value={10} onPressValue={noop} />);
    expect(screen.queryByLabelText(/^(Aumentar|Diminuir)/)).toBeNull();
  });

  it('shows reps and a time the way the stopwatch writes it, and says them to screen readers', async () => {
    const { rerender } = await render(<SetValue mode="reps" value={10} onPressValue={noop} />);
    expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toBeOnTheScreen();

    await rerender(<SetValue mode="seconds" value={65} onPressValue={noop} />);
    expect(screen.getByText('1:05')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tempo, 1 min 5 s, toque para digitar')).toBeOnTheScreen();

    await rerender(<SetValue mode="load" value={null} onPressValue={noop} />);
    expect(screen.getByText('–')).toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, sem valor, toque para digitar')).toBeOnTheScreen();
  });

  it('draws the number underlined with dots, to read as something to tap, and fitted to its half', async () => {
    await render(<SetValue mode="seconds" value={2684} onPressValue={noop} />);

    expect(screen.getByTestId('seconds-digits')).toHaveStyle({
      borderBottomWidth: 2,
      borderStyle: 'dotted',
    });
    const number = screen.getByText('44:44');
    expect(number).toHaveProp('adjustsFontSizeToFit', true);
    expect(number).toHaveProp('numberOfLines', 1);
    expect(number.props.minimumFontScale).toBeGreaterThan(0);
    expect(number.props.minimumFontScale).toBeLessThanOrEqual(0.7);
  });

  it('centres the column on its half, with the number and its unit on one line', async () => {
    await render(<SetValue mode="load" value={42500} onPressValue={noop} />);

    expect(screen.getByTestId('load-column')).toHaveStyle({ flex: 1, alignItems: 'center' });
    expect(screen.getByTestId('load-figure')).toHaveStyle({
      flexDirection: 'row',
      justifyContent: 'center',
    });
    const parts = screen
      .getByTestId('load-figure')
      .children.map((child) => (typeof child === 'string' ? child : child.props.testID));
    expect(parts).toEqual(['load-value']);
    expect(within(screen.getByTestId('load-value')).getByText('kg')).toBeOnTheScreen();
  });

  describe('the unit of reps and time', () => {
    it('opens the choice of measure from its selector, and the number still opens the edit screen', async () => {
      const onPressUnit = jest.fn();
      const onPressValue = jest.fn();
      const { rerender } = await render(
        <SetValue mode="reps" value={10} onPressValue={onPressValue} onPressUnit={onPressUnit} />,
      );
      const unit = screen.getByLabelText('Medida desta série: repetições');
      expect(within(unit).getByText('reps')).toBeOnTheScreen();
      await fireEvent.press(unit);
      expect(onPressUnit).toHaveBeenCalledTimes(1);
      expect(onPressValue).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByLabelText('Repetições, 10, toque para digitar'));
      expect(onPressValue).toHaveBeenCalledTimes(1);

      await rerender(
        <SetValue mode="seconds" value={32} onPressValue={noop} onPressUnit={onPressUnit} />,
      );
      const timeUnit = screen.getByLabelText('Medida desta série: tempo');
      expect(within(timeUnit).getByText('min')).toBeOnTheScreen();
      await fireEvent.press(timeUnit);
      expect(onPressUnit).toHaveBeenCalledTimes(2);
    });

    it('keeps the unit as plain text without a selector', async () => {
      await render(<SetValue mode="seconds" value={32} onPressValue={noop} />);
      expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
      expect(screen.getByText('min')).toBeOnTheScreen();
    });

    it('never makes the load a selector: it is always kg', async () => {
      await render(<SetValue mode="load" value={32000} onPressValue={noop} onPressUnit={noop} />);
      expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
      expect(screen.getByText('kg')).toBeOnTheScreen();
    });

    it('gives the selector room to be touched beyond its small box', async () => {
      await render(<SetValue mode="seconds" value={32} onPressValue={noop} onPressUnit={noop} />);
      const slop = screen.getByLabelText('Medida desta série: tempo').props.hitSlop as number;
      expect(slop).toBeGreaterThanOrEqual(8);
      expect(slop).toBeLessThanOrEqual(10);
    });
  });

  describe('the line under the load', () => {
    it('is drawn centred under the number, and not under reps or time', async () => {
      const { rerender } = await render(
        <SetValue mode="load" value={42500} onPressValue={noop} under={<ChildLine />} />,
      );
      expect(within(screen.getByTestId('load-column')).getByTestId('under')).toBeOnTheScreen();
      expect(screen.getByTestId('load-line')).toHaveStyle({ alignSelf: 'center' });

      await rerender(<SetValue mode="reps" value={10} onPressValue={noop} />);
      expect(screen.queryByTestId('reps-line')).toBeNull();
    });

    it('needs no measuring: it is there at once, readable and focusable', async () => {
      await render(
        <SetValue mode="load" value={42500} onPressValue={noop} under={<ChildLine />} />,
      );
      const line = screen.getByTestId('load-line');
      expect(line.props.importantForAccessibility).toBeUndefined();
      expect(line.props.accessibilityElementsHidden).toBeUndefined();
      expect(StyleSheet.flatten(line.props.style)).not.toHaveProperty('opacity');
      expect(StyleSheet.flatten(line.props.style)).not.toHaveProperty('transform');
    });
  });
});

function ChildLine() {
  return <Text testID="under">peso total</Text>;
}

describe('SetValue: the difference to last time', () => {
  const up: ValueDiff = { field: 'load', direction: 'up', text: '1 kg', spoken: '1 kg a mais' };
  const down: ValueDiff = {
    field: 'load',
    direction: 'down',
    text: '2,5 kg',
    spoken: '2,5 kg a menos',
  };

  it('shows a green triangle and the amount above the number, centred', async () => {
    await render(<SetValue mode="load" value={14000} onPressValue={noop} diff={up} />);
    const diff = screen.getByTestId('load-diff');
    expect(within(diff).getByTestId('diff-up')).toHaveStyle({ borderBottomColor: colors.up });
    expect(within(diff).getByText('1 kg')).toHaveStyle({ color: colors.up });
    expect(diff).toHaveStyle({ flexDirection: 'row', alignSelf: 'center' });
    // Above the number: it comes before it in the column.
    const column = screen.getByTestId('load-column');
    const order = column.children.map((child) =>
      typeof child === 'string' ? child : child.props.testID,
    );
    expect(order.indexOf('load-diff')).toBeLessThan(order.indexOf('load-figure'));
  });

  it('shows a red triangle for a value that went down', async () => {
    await render(<SetValue mode="load" value={100000} onPressValue={noop} diff={down} />);
    const diff = screen.getByTestId('load-diff');
    expect(within(diff).getByTestId('diff-down')).toHaveStyle({ borderTopColor: colors.danger });
    expect(within(diff).getByText('2,5 kg')).toHaveStyle({ color: colors.danger });
  });

  it('shows nothing when there is no difference, but keeps its room so the two numbers stay level', async () => {
    const { rerender } = await render(
      <SetValue mode="load" value={14000} onPressValue={noop} diff={null} />,
    );
    expect(screen.queryByTestId('load-diff')).toBeNull();
    expect(screen.queryByTestId('diff-up')).toBeNull();
    expect(screen.queryByTestId('diff-down')).toBeNull();
    const room = screen.getByTestId('load-diff-room');
    expect(room).toBeOnTheScreen();
    const height = (StyleSheet.flatten(room.props.style) as { minHeight: number }).minHeight;

    await rerender(<SetValue mode="load" value={14000} onPressValue={noop} diff={up} />);
    expect(screen.getByTestId('load-diff-room')).toHaveStyle({ minHeight: height });
  });

  it('tells the difference to screen readers in the label of the value, and nowhere else', async () => {
    await render(<SetValue mode="load" value={14000} onPressValue={noop} diff={up} />);
    expect(
      screen.getByLabelText('Carga, 14 kg, 1 kg a mais que na última vez, toque para digitar'),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Carga, 14 kg, toque para digitar')).toBeNull();
  });

  it('says "a menos" for a drop, for reps and for time', async () => {
    const reps: ValueDiff = {
      field: 'reps',
      direction: 'down',
      text: '1 rep',
      spoken: '1 repetição a menos',
    };
    const seconds: ValueDiff = {
      field: 'seconds',
      direction: 'up',
      text: '0:05',
      spoken: '5 segundos a mais',
    };
    const { rerender } = await render(
      <SetValue mode="reps" value={9} onPressValue={noop} onPressUnit={noop} diff={reps} />,
    );
    expect(
      screen.getByLabelText(
        'Repetições, 9, 1 repetição a menos que na última vez, toque para digitar',
      ),
    ).toBeOnTheScreen();
    await rerender(
      <SetValue mode="seconds" value={65} onPressValue={noop} onPressUnit={noop} diff={seconds} />,
    );
    expect(
      screen.getByLabelText(
        'Tempo, 1 min 5 s, 5 segundos a mais que na última vez, toque para digitar',
      ),
    ).toBeOnTheScreen();
    expect(within(screen.getByTestId('seconds-diff')).getByText('0:05')).toBeOnTheScreen();
  });

  it('keeps the difference at its drawn size when the system font grows', async () => {
    await render(<SetValue mode="load" value={14000} onPressValue={noop} diff={up} />);
    expect(within(screen.getByTestId('load-diff')).getByText('1 kg')).toHaveProp(
      'maxFontSizeMultiplier',
      1,
    );
  });
});
