import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import type { PadMode } from './numberPadInput';
import { ValueEditScreen } from './ValueEditScreen';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';

const noop = () => undefined;

type Overrides = Partial<React.ComponentProps<typeof ValueEditScreen>>;

function edit(field: PadMode, value: number | null, text: string, overrides: Overrides = {}) {
  return (
    <ValueEditScreen
      field={field}
      text={text}
      value={value}
      stepGrams={2500}
      canConfirm
      onStep={noop}
      onKey={noop}
      onConfirm={noop}
      onBack={noop}
      {...overrides}
    />
  );
}

describe('ValueEditScreen: the display head (D2, mockup 79)', () => {
  it('names the load type at the left of the display: "PESO TOTAL" or "CADA LADO"', async () => {
    const { rerender } = await render(edit('load', 42500, '42,5', { loadType: 'total' }));
    expect(screen.getByText('PESO TOTAL')).toBeOnTheScreen();
    await rerender(edit('load', 42500, '42,5', { loadType: 'per_side' }));
    expect(screen.getByText('CADA LADO')).toBeOnTheScreen();
  });

  it('names the field for reps and time: "REPS" and "TEMPO"', async () => {
    const { rerender } = await render(edit('reps', 12, '12'));
    expect(screen.getByText('REPS')).toBeOnTheScreen();
    await rerender(edit('seconds', 62, '102'));
    expect(screen.getByText('TEMPO')).toBeOnTheScreen();
  });

  it('shows the difference to last time at the right, green up and red down', async () => {
    const up = { field: 'load', direction: 'up', text: '5 kg', spoken: '5 kg a mais' } as const;
    const { rerender } = await render(edit('load', 85000, '85', { diff: up }));
    expect(screen.getByText('5 kg')).toHaveStyle({ color: colors.up });
    const down = {
      field: 'load',
      direction: 'down',
      text: '2,5 kg',
      spoken: '2,5 kg a menos',
    } as const;
    await rerender(edit('load', 77500, '77,5', { diff: down }));
    expect(screen.getByText('2,5 kg')).toHaveStyle({ color: colors.danger });
  });

  it('shows no difference when there is none', async () => {
    await render(edit('load', 85000, '85', { diff: null }));
    expect(screen.queryByTestId('edit-diff')).toBeNull();
  });
});

describe('ValueEditScreen: what it shows', () => {
  it('shows the number big, with the caret and its unit beside it', async () => {
    await render(edit('load', 42500, '42,5'));

    const number = screen.getByText('42,5');
    // About 64, in the title font (mockup 68).
    expect(number).toHaveStyle({ fontSize: 64, lineHeight: 72 });
    expect(number).toHaveProp('adjustsFontSizeToFit', true);
    expect(screen.getByTestId('edit-caret')).toBeOnTheScreen();
    expect(screen.getByText('kg')).toBeOnTheScreen();
  });

  it('writes the unit of each field: kg, reps and min', async () => {
    const { rerender } = await render(edit('reps', 12, '12'));
    expect(screen.getByText('reps')).toBeOnTheScreen();
    await rerender(edit('seconds', 62, '102'));
    expect(screen.getByText('min')).toBeOnTheScreen();
  });

  it('shows the text typed, a time as the clock its digits read', async () => {
    const { rerender } = await render(edit('load', 42500, '67,'));
    expect(screen.getByText('67,')).toBeOnTheScreen();
    await rerender(edit('seconds', 62, '102'));
    expect(screen.getByText('1:02')).toBeOnTheScreen();
    await rerender(edit('seconds', 62, '1'));
    expect(screen.getByText('0:01')).toBeOnTheScreen();
    await rerender(edit('seconds', 62, '1234'));
    expect(screen.getByText('12:34')).toBeOnTheScreen();
    // Nothing typed yet: the field is empty, not "0:00".
    await rerender(edit('seconds', 62, ''));
    expect(screen.queryByText('0:00')).toBeNull();
    // A load or repetitions are not turned into a clock.
    await rerender(edit('reps', 12, '102'));
    expect(screen.getByText('102')).toBeOnTheScreen();
  });

  it('has nothing else: no header, no pause, no difference, no load type, no measure, no foot button', async () => {
    await render(edit('load', 42500, '42,5'));

    expect(screen.queryByText('Resumo do treino')).toBeNull();
    expect(screen.queryByLabelText('Pausar treino')).toBeNull();
    expect(screen.queryByText(/última vez/)).toBeNull();
    expect(screen.queryByTestId('diff-up')).toBeNull();
    expect(screen.queryByText(/peso total|cada lado/)).toBeNull();
    expect(screen.queryByLabelText(/Medida desta série/)).toBeNull();
    expect(screen.queryByLabelText(/^Tipo de carga/)).toBeNull();
    expect(screen.queryByText('Concluir série')).toBeNull();
    expect(screen.queryByText('Remover série')).toBeNull();
  });
});

describe('ValueEditScreen: the spoken number', () => {
  it('names the field and says the number as it is typed, in a polite live region', async () => {
    const { rerender } = await render(edit('load', 30500, '30,5'));
    const figure = screen.getByLabelText('Carga, 30,5 kg');
    expect(figure).toHaveProp('accessibilityLiveRegion', 'polite');
    await rerender(edit('reps', 12, '12'));
    expect(screen.getByLabelText('Repetições, 12')).toBeOnTheScreen();
    await rerender(edit('seconds', 62, '102'));
    expect(screen.getByLabelText('Tempo, 1 min 2 s')).toBeOnTheScreen();
    await rerender(edit('seconds', 62, ''));
    expect(screen.getByLabelText('Tempo, sem valor')).toBeOnTheScreen();
  });
});

describe('ValueEditScreen: the step buttons', () => {
  const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

  it('say the step of the load of the exercise with its unit: "− 2,5 kg" (D2)', async () => {
    const onStep = jest.fn();
    const { rerender } = await render(edit('load', 42500, '42,5', { onStep }));
    expect(screen.getByText('− 2,5 kg')).toBeOnTheScreen();
    expect(screen.getByText('+ 2,5 kg')).toBeOnTheScreen();
    await press('Aumentar carga');
    expect(onStep).toHaveBeenLastCalledWith(45000);
    await press('Diminuir carga');
    expect(onStep).toHaveBeenLastCalledWith(40000);

    await rerender(edit('load', 65000, '65', { onStep, stepGrams: 10000 }));
    expect(screen.getByText('− 10 kg')).toBeOnTheScreen();
    expect(screen.getByText('+ 10 kg')).toBeOnTheScreen();
    await press('Aumentar carga');
    expect(onStep).toHaveBeenLastCalledWith(75000);
    await rerender(edit('load', 65000, '65', { onStep, stepGrams: 1000 }));
    expect(screen.getByText('+ 1 kg')).toBeOnTheScreen();
  });

  it('say a step of two decimals as it is, and round the load to 0,1 kg (user, 07/12/2026)', async () => {
    const onStep = jest.fn();
    const { rerender } = await render(edit('load', 20000, '20', { onStep, stepGrams: 1250 }));
    expect(screen.getByText('− 1,25 kg')).toBeOnTheScreen();
    expect(screen.getByText('+ 1,25 kg')).toBeOnTheScreen();
    await press('Aumentar carga');
    expect(onStep).toHaveBeenLastCalledWith(21300);
    await press('Diminuir carga');
    expect(onStep).toHaveBeenLastCalledWith(18800);

    // From an empty field "+" lands on the step, rounded the same way.
    await rerender(edit('load', null, '', { onStep, stepGrams: 1250 }));
    await press('Aumentar carga');
    expect(onStep).toHaveBeenLastCalledWith(1300);
  });

  it('say "− 1" / "+ 1" for reps and step by one', async () => {
    const onStep = jest.fn();
    await render(edit('reps', 12, '12', { onStep }));
    expect(screen.getByText('− 1')).toBeOnTheScreen();
    expect(screen.getByText('+ 1')).toBeOnTheScreen();
    await press('Aumentar repetições');
    expect(onStep).toHaveBeenLastCalledWith(13);
    await press('Diminuir repetições');
    expect(onStep).toHaveBeenLastCalledWith(11);
  });

  it('say "− 5 s" / "+ 5 s" for time and step by five seconds across the minute', async () => {
    const onStep = jest.fn();
    const { rerender } = await render(edit('seconds', 62, '102', { onStep }));
    expect(screen.getByText('− 5 s')).toBeOnTheScreen();
    expect(screen.getByText('+ 5 s')).toBeOnTheScreen();
    await press('Aumentar tempo');
    expect(onStep).toHaveBeenLastCalledWith(67);
    await press('Diminuir tempo');
    expect(onStep).toHaveBeenLastCalledWith(57);
    await rerender(edit('seconds', 58, '58', { onStep }));
    await press('Aumentar tempo');
    expect(onStep).toHaveBeenLastCalledWith(63);
  });

  it('stretch symmetrically across the bar above the pad (mockup 79 3+)', async () => {
    await render(edit('load', 42500, '42,5'));
    expect(screen.getByLabelText('Aumentar carga')).toHaveStyle({ flex: 1, minHeight: 54 });
    expect(screen.getByLabelText('Diminuir carga')).toHaveStyle({ flex: 1, minHeight: 54 });
  });

  it('stop at the limits of a load: 0 and 999,9 kg', async () => {
    const onStep = jest.fn();
    const { rerender } = await render(edit('load', 1000, '1', { onStep }));
    await press('Diminuir carga');
    expect(onStep).toHaveBeenLastCalledWith(0);

    await rerender(edit('load', 0, '0', { onStep }));
    expect(screen.getByLabelText('Diminuir carga')).toBeDisabled();
    expect(screen.getByLabelText('Aumentar carga')).toBeEnabled();

    await rerender(edit('load', 999000, '999', { onStep }));
    await press('Aumentar carga');
    expect(onStep).toHaveBeenLastCalledWith(999900);
    await rerender(edit('load', 999900, '999,9', { onStep }));
    expect(screen.getByLabelText('Aumentar carga')).toBeDisabled();
    expect(screen.getByLabelText('Diminuir carga')).toBeEnabled();

    onStep.mockClear();
    await press('Aumentar carga');
    expect(onStep).not.toHaveBeenCalled();
  });

  it('stop at the limits of reps: 1 and 999', async () => {
    const onStep = jest.fn();
    const { rerender } = await render(edit('reps', 1, '1', { onStep }));
    expect(screen.getByLabelText('Diminuir repetições')).toBeDisabled();
    await press('Diminuir repetições');
    expect(onStep).not.toHaveBeenCalled();

    await rerender(edit('reps', 999, '999', { onStep }));
    expect(screen.getByLabelText('Aumentar repetições')).toBeDisabled();
    await press('Aumentar repetições');
    expect(onStep).not.toHaveBeenCalled();
  });

  it('go down to 0 repetitions when the field takes 0 (a part after the first, mockup 243)', async () => {
    const onStep = jest.fn();
    await render(edit('reps', 1, '1', { onStep, minReps: 0 }));
    expect(screen.getByLabelText('Diminuir repetições')).not.toBeDisabled();
    await press('Diminuir repetições');
    expect(onStep).toHaveBeenCalledWith(0);
  });

  it('show the hint under the display when given (mockup 243 · Tela 2)', async () => {
    await render(edit('reps', 0, '0', { minReps: 0, hint: '0 encerra a série nesta parte' }));
    expect(screen.getByText('0 encerra a série nesta parte')).toBeOnTheScreen();
  });

  it('stop at the limits of time: 1 s and 99:59', async () => {
    const onStep = jest.fn();
    const { rerender } = await render(edit('seconds', 3, '3', { onStep }));
    await press('Diminuir tempo');
    expect(onStep).toHaveBeenLastCalledWith(1);

    await rerender(edit('seconds', 1, '1', { onStep }));
    expect(screen.getByLabelText('Diminuir tempo')).toBeDisabled();

    await rerender(edit('seconds', 5997, '9957', { onStep }));
    await press('Aumentar tempo');
    expect(onStep).toHaveBeenLastCalledWith(5999);
    await rerender(edit('seconds', 5999, '9959', { onStep }));
    expect(screen.getByLabelText('Aumentar tempo')).toBeDisabled();
  });

  it('start from the step on an empty field, "−" going to the lowest value', async () => {
    const onStep = jest.fn();
    const { rerender } = await render(edit('load', null, '', { onStep }));
    await press('Aumentar carga');
    expect(onStep).toHaveBeenLastCalledWith(2500);
    await press('Diminuir carga');
    expect(onStep).toHaveBeenLastCalledWith(0);

    await rerender(edit('reps', null, '', { onStep }));
    await press('Aumentar repetições');
    expect(onStep).toHaveBeenLastCalledWith(1);
    await rerender(edit('seconds', null, '', { onStep }));
    await press('Aumentar tempo');
    expect(onStep).toHaveBeenLastCalledWith(5);
    await press('Diminuir tempo');
    expect(onStep).toHaveBeenLastCalledWith(1);
  });

  it('draw the sign in the accent colour', async () => {
    await render(edit('load', 42500, '42,5'));
    expect(screen.getByText('+ 2,5 kg')).toHaveStyle({ color: colors.accent });
  });
});

describe('ValueEditScreen: the back button and the pad', () => {
  it('has an outlined 44 by 44 back button that says it does not keep the number', async () => {
    const onBack = jest.fn();
    await render(edit('load', 42500, '42,5', { onBack }));

    const back = screen.getByRole('button', { name: 'Voltar sem guardar' });
    expect(back).toHaveStyle({ width: 44, height: 44, borderWidth: 1.5 });
    await fireEvent.press(back);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('passes the keys of the pad on, and OK confirms', async () => {
    const onKey = jest.fn();
    const onConfirm = jest.fn();
    await render(edit('load', 42500, '42,5', { onKey, onConfirm }));

    await fireEvent.press(screen.getByRole('button', { name: '7' }));
    expect(onKey).toHaveBeenLastCalledWith('7');
    await fireEvent.press(screen.getByRole('button', { name: 'Vírgula' }));
    expect(onKey).toHaveBeenLastCalledWith(',');
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('does not confirm text that is not a number', async () => {
    const onConfirm = jest.fn();
    await render(edit('load', 42500, '', { onConfirm, canConfirm: false }));
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('has the pad of the mode: a comma for the load only', async () => {
    const { rerender } = await render(edit('load', 42500, '42,5'));
    expect(screen.getByRole('button', { name: 'Vírgula' })).toBeOnTheScreen();
    await rerender(edit('reps', 12, '12'));
    expect(screen.queryByRole('button', { name: 'Vírgula' })).toBeNull();
  });
});

describe('ValueEditScreen: a plain number (G2, mockups 174 and 175)', () => {
  it('has no step buttons without onStep', async () => {
    await render(edit('load', 2500, '2,5', { onStep: undefined }));
    expect(screen.queryByRole('button', { name: 'Aumentar carga' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Diminuir carga' })).toBeNull();
    expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();
  });

  it('leaves the kicker out when it is null', async () => {
    await render(edit('load', 2500, '2,5', { kicker: null }));
    expect(screen.queryByText('PESO TOTAL')).toBeNull();
  });
});

describe('ValueEditScreen: the whole exercise name (mockup 223)', () => {
  const context = { title: 'Carga · 1ª série', subtitle: 'Remada curvada com barra' };

  it('opens on a tap of the cut exercise name under the title', async () => {
    await renderWithProviders(edit('load', 42500, '42,5', { context }));
    await measureLines('value-edit-subtitle-measure', 2);
    await fireEvent.press(screen.getByText('Remada curvada com barra'));
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing on a tap of a whole name', async () => {
    await renderWithProviders(edit('load', 42500, '42,5', { context }));
    await measureLines('value-edit-subtitle-measure', 1);
    await fireEvent.press(screen.getByText('Remada curvada com barra'));
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });
});
