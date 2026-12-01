import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { StopwatchRunning, StopwatchStart } from './TimedSetSteps';

const noop = () => undefined;
// The svg of an icon is hidden from accessibility.
const hidden = { includeHiddenElements: true };

describe('StopwatchStart', () => {
  it('starts with "0:00", "Iniciar cronômetro" and "digitar o tempo", and nothing else', async () => {
    await render(
      <StopwatchStart color={colors.accent} onStart={noop} onType={noop} onPressUnit={noop} />,
    );
    expect(screen.getByText('0:00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Medida desta série: tempo')).toBeOnTheScreen();
    expect(screen.getByText('s')).toBeOnTheScreen();
    expect(screen.getByText('Iniciar cronômetro')).toBeOnTheScreen();
    expect(screen.getByText('digitar o tempo')).toBeOnTheScreen();
    expect(screen.getByTestId('stopwatch-play-icon', hidden)).toBeOnTheScreen();
    // No load, no confirm button, no hint sentences: only these four texts.
    expect(screen.queryByText('kg')).toBeNull();
    expect(screen.queryByText('Concluir série')).toBeNull();
    expect(screen.queryByText('Parar')).toBeNull();
  });

  it('starts, types and opens the measure from its three controls', async () => {
    const onStart = jest.fn();
    const onType = jest.fn();
    const onPressUnit = jest.fn();
    await render(
      <StopwatchStart
        color={colors.warmup}
        onStart={onStart}
        onType={onType}
        onPressUnit={onPressUnit}
      />,
    );
    await fireEvent.press(screen.getByText('Iniciar cronômetro'));
    expect(onStart).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('digitar o tempo'));
    expect(onType).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText('Medida desta série: tempo'));
    expect(onPressUnit).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('draws the start button outlined in the colour of the kind', async () => {
    await render(
      <StopwatchStart color={colors.warmup} onStart={noop} onType={noop} onPressUnit={noop} />,
    );
    const start = screen.getByRole('button', { name: 'Iniciar cronômetro' });
    expect(start).toHaveStyle({ borderColor: colors.warmup });
    expect(screen.getByText('Iniciar cronômetro')).toHaveStyle({ color: colors.warmup });
  });
});

describe('StopwatchRunning', () => {
  it('shows the running time and "Parar" only', async () => {
    const onStop = jest.fn();
    await render(<StopwatchRunning color={colors.accent} elapsedSeconds={32} onStop={onStop} />);
    expect(screen.getByText('0:32')).toHaveStyle({ color: colors.accent });
    expect(screen.getByLabelText('Cronômetro, 32 s')).toBeOnTheScreen();
    expect(screen.getByText('Parar')).toBeOnTheScreen();
    expect(screen.getByTestId('stopwatch-stop-icon', hidden)).toBeOnTheScreen();
    expect(screen.queryByText('Iniciar cronômetro')).toBeNull();
    expect(screen.queryByText('digitar o tempo')).toBeNull();
    expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
    expect(screen.queryByText('kg')).toBeNull();
    await fireEvent.press(screen.getByText('Parar'));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('writes minutes and tells them to screen readers', async () => {
    await render(<StopwatchRunning color={colors.warmup} elapsedSeconds={70} onStop={noop} />);
    expect(screen.getByText('1:10')).toHaveStyle({ color: colors.warmup });
    expect(screen.getByLabelText('Cronômetro, 1 min 10 s')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Parar' })).toHaveStyle({
      backgroundColor: colors.warmup,
    });
  });
});
