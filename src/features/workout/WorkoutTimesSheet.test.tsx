import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { WorkoutTimesSheet } from './WorkoutTimesSheet';

const mockOpen = jest.mocked(DateTimePickerAndroid.open);

beforeEach(() => {
  mockOpen.mockReset();
});

const DATE = '2026-11-25';
const at = (hour: number, minute: number) => new Date(2026, 10, 25, hour, minute).getTime();

type Overrides = Partial<React.ComponentProps<typeof WorkoutTimesSheet>>;

async function renderSheet(overrides: Overrides = {}) {
  const onSave = jest.fn();
  const onClose = jest.fn();
  await render(
    <WorkoutTimesSheet
      visible
      date={DATE}
      startedAt={null}
      endedAt={null}
      onSave={onSave}
      onClose={onClose}
      {...overrides}
    />,
  );
  return { onSave, onClose };
}

/** Opens the clock of a row and answers it with a time; the date it answers with is another day. */
async function pick(row: 'Início' | 'Fim', hour: number, minute: number) {
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${row}`) }));
  const options = mockOpen.mock.calls.at(-1)?.[0];
  if (!options) throw new Error('The clock did not open');
  await act(async () => {
    options.onChange?.(
      { type: 'set', nativeEvent: {} } as never,
      new Date(2030, 0, 1, hour, minute),
    );
  });
  return options;
}

describe('WorkoutTimesSheet', () => {
  it('shows the title, the two rows, the note and the two buttons', async () => {
    await renderSheet({ startedAt: at(18, 18), endedAt: at(18, 52) });

    expect(screen.getByText('Horário do treino')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Início/ })).toHaveTextContent(/18:18/);
    expect(screen.getByRole('button', { name: /^Fim/ })).toHaveTextContent(/18:52/);
    expect(
      screen.getByText('A duração passa a ser o intervalo entre início e fim.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  });

  it('renders nothing while it is not visible', async () => {
    await renderSheet({ visible: false });

    expect(screen.queryByText('Horário do treino')).not.toBeOnTheScreen();
  });

  it('keeps "Salvar" off until there is a start and a later end', async () => {
    const { onSave } = await renderSheet();
    const save = () => screen.getByRole('button', { name: 'Salvar' });
    expect(save()).toBeDisabled();

    await pick('Início', 18, 18);
    expect(save()).toBeDisabled();

    await pick('Fim', 18, 18);
    expect(save()).toBeDisabled();

    await pick('Fim', 17, 50);
    expect(save()).toBeDisabled();

    await pick('Fim', 18, 52);
    expect(save()).toBeEnabled();

    await fireEvent.press(save());
    expect(onSave).toHaveBeenCalledWith({ startedAt: at(18, 18), endedAt: at(18, 52) });
  });

  it('opens the system clock in 24 hour mode on the time of the row', async () => {
    await renderSheet({ startedAt: at(18, 18), endedAt: at(18, 52) });

    const options = await pick('Fim', 19, 5);

    expect(options.mode).toBe('time');
    expect(options.is24Hour).toBe(true);
    expect(options.value).toEqual(new Date(at(18, 52)));
  });

  it('places the chosen times on the day of the workout, whatever day the clock answers with', async () => {
    const { onSave } = await renderSheet();

    await pick('Início', 9, 30);
    await pick('Fim', 10, 15);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(onSave).toHaveBeenCalledWith({ startedAt: at(9, 30), endedAt: at(10, 15) });
    expect(screen.getByRole('button', { name: /^Início/ })).toHaveTextContent(/09:30/);
  });

  it('ignores a clock that was dismissed', async () => {
    await renderSheet();
    await fireEvent.press(screen.getByRole('button', { name: /^Início/ }));
    const options = mockOpen.mock.calls.at(-1)?.[0];

    await act(async () => {
      options?.onChange?.({ type: 'dismissed', nativeEvent: {} } as never, undefined);
    });

    expect(screen.getByRole('button', { name: /^Início/ })).not.toHaveTextContent(/\d\d:\d\d/);
  });

  it('closes from "Cancelar" without saving', async () => {
    const { onSave, onClose } = await renderSheet({ startedAt: at(18, 18), endedAt: at(18, 52) });

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });
});
