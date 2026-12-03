import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { StopwatchRunning, StopwatchStart } from './TimedSetSteps';

const noop = () => undefined;

describe('StopwatchStart', () => {
  it('starts with "0:00", the unit selector and "digitar o tempo", and no button to start', async () => {
    await render(<StopwatchStart onType={noop} onPressUnit={noop} />);
    expect(screen.getByText('0:00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Medida desta série: tempo')).toBeOnTheScreen();
    expect(screen.getByText('min')).toBeOnTheScreen();
    expect(screen.queryByText('s')).toBeNull();
    expect(screen.getByText('digitar o tempo')).toBeOnTheScreen();
    // The button that starts the stopwatch is at the foot of the screen now.
    expect(screen.queryByText('Iniciar cronômetro')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Iniciar cronômetro' })).toBeNull();
    // No load, no confirm button, no hint sentences.
    expect(screen.queryByText('kg')).toBeNull();
    expect(screen.queryByText('Concluir série')).toBeNull();
    expect(screen.queryByText('Parar')).toBeNull();
  });

  it('types and opens the measure from its two controls', async () => {
    const onType = jest.fn();
    const onPressUnit = jest.fn();
    await render(<StopwatchStart onType={onType} onPressUnit={onPressUnit} />);
    await fireEvent.press(screen.getByText('digitar o tempo'));
    expect(onType).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText('Medida desta série: tempo'));
    expect(onPressUnit).toHaveBeenCalledTimes(1);
  });
});

describe('StopwatchRunning', () => {
  it('shows only the running time while the stopwatch runs', async () => {
    await render(<StopwatchRunning color={colors.accent} elapsedSeconds={32} />);
    expect(screen.getByText('0:32')).toHaveStyle({ color: colors.accent });
    expect(screen.getByLabelText('Cronômetro, 32 s')).toBeOnTheScreen();
    expect(screen.queryByText('Parar')).toBeNull();
    expect(screen.queryByText('Iniciar cronômetro')).toBeNull();
    expect(screen.queryByText('digitar o tempo')).toBeNull();
    expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
    expect(screen.queryByText('kg')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('writes minutes and tells them to screen readers, in the colour of the kind', async () => {
    await render(<StopwatchRunning color={colors.warmup} elapsedSeconds={70} />);
    expect(screen.getByText('1:10')).toHaveStyle({ color: colors.warmup });
    expect(screen.getByLabelText('Cronômetro, 1 min 10 s')).toBeOnTheScreen();
  });
});
