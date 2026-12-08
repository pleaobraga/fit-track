import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, type ViewStyle } from 'react-native';

import * as machineSettingsRepository from '@/db/repositories/machineSettings';
import { createPlace } from '@/db/repositories/places';
import type { Db } from '@/db/types';
import type { MachineSetting, ShownSettings } from '@/domain/machineSettings';
import { listErrors } from '@/errors/errorLog';
import { exerciseId, seededDb } from '@/testing/routineFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors, spacing } from '@/theme/tokens';
import { ACTION_CHANGE_GUARD_MS, footClock } from '@/features/workout/useFootGuard';

import { MachineSettingsSheet } from './MachineSettingsSheet';
import { useMachineSettings } from './useMachineSettings';

afterEach(() => jest.restoreAllMocks());

// The bottom buttons ignore presses for a moment after the mode changes. By default the clock they read
// is well past that at every look, so a test may press at once; the tests of the guard take the clock
// in their own hands.
let footTime: jest.SpyInstance<number, []>;
beforeEach(() => {
  let tick = 0;
  footTime = jest
    .spyOn(footClock, 'now')
    .mockImplementation(() => (tick += 2 * ACTION_CHANGE_GUARD_MS));
});

const seat: MachineSetting = { name: 'Altura do banco', value: '4' };
const back: MachineSetting = { name: 'Encosto', value: '2' };

function shownOf(
  settings: MachineSetting[],
  flags: Partial<Pick<ShownSettings, 'fromDefault' | 'leftEmpty'>> = {},
): ShownSettings {
  return { settings, fromDefault: false, leftEmpty: false, ...flags };
}

const NOTHING = shownOf([]);

type Overrides = {
  shown?: ShownSettings;
  placeName?: string | null;
  /** What the screen reads again after a save that went through. */
  afterSave?: ShownSettings;
  /** The screen refreshes late: `afterSave` reaches the sheet one render after the save went through. */
  late?: boolean;
  onSave?: (settings: MachineSetting[]) => boolean;
  onClose?: () => void;
};

/**
 * The sheet is controlled by the screen: a save that goes through hands the sheet the list read again in
 * the same update, as `useMachineSettings` does.
 */
async function renderSheet({
  shown = shownOf([seat, back]),
  afterSave,
  late = false,
  ...overrides
}: Overrides = {}) {
  const onSave = overrides.onSave ?? jest.fn(() => true);
  const onClose = overrides.onClose ?? jest.fn();
  const placeName = overrides.placeName === undefined ? 'Smart Fit Centro' : overrides.placeName;
  function Screen() {
    const [current, setCurrent] = useState(shown);
    // With `late`, the save only marks the list to read; it reaches the sheet in a render of its own, after
    // the render that already shows the save went through.
    const [arriving, setArriving] = useState<ShownSettings | null>(null);
    useEffect(() => {
      if (arriving) setCurrent(arriving);
    }, [arriving]);
    return (
      <MachineSettingsSheet
        visible
        exerciseName="Supino articulado"
        placeName={placeName}
        shown={current}
        onSave={(settings) => {
          const done = onSave(settings);
          if (done && afterSave) {
            if (late) setArriving(afterSave);
            else setCurrent(afterSave);
          }
          return done;
        }}
        onClose={onClose}
      />
    );
  }
  const view = await render(<Screen />);
  return { ...view, onSave, onClose };
}

/** The sheet driven by the real hook and a real database, as the screens that open it will do. */
async function renderWithHook(db: Db, place: string | null, onClose = jest.fn()) {
  const exercise = exerciseId(db, 'Voador');
  function Screen() {
    const machine = useMachineSettings(exercise, place, 'Teste');
    return (
      <MachineSettingsSheet
        visible
        exerciseName="Voador"
        placeName={place === null ? null : 'Smart Fit Centro'}
        shown={machine.shown}
        onSave={machine.save}
        onClose={onClose}
      />
    );
  }
  await renderWithProviders(<Screen />, { db });
  return { onClose };
}

describe('MachineSettingsSheet', () => {
  it('opens to read: each name and value, "Fechar" and "Editar", under the exercise and the place', async () => {
    await renderSheet();

    expect(screen.getByText('Ajustes do aparelho')).toBeOnTheScreen();
    expect(screen.getByText('Supino articulado · Smart Fit Centro')).toBeOnTheScreen();
    expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
    expect(screen.getByText('4')).toBeOnTheScreen();
    expect(screen.getByText('Encosto')).toBeOnTheScreen();
    expect(screen.getByText('2')).toBeOnTheScreen();
    expect(screen.getByText('Fechar')).toBeOnTheScreen();
    expect(screen.getByText('Editar')).toBeOnTheScreen();
    expect(screen.queryByText('Do padrão.')).toBeNull();
    expect(screen.queryByPlaceholderText('–')).toBeNull();
  });

  it('names only the exercise without a place', async () => {
    await renderSheet({ placeName: null });

    expect(screen.getByText('Supino articulado')).toBeOnTheScreen();
    expect(screen.queryByText(/·/u)).toBeNull();
  });

  it('closes on "Fechar"', async () => {
    const { onClose } = await renderSheet();

    await fireEvent.press(screen.getByText('Fechar'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says "Do padrão." and that a change stays at this place, for a place still on the default', async () => {
    await renderSheet({ shown: shownOf([seat, back], { fromDefault: true }) });

    expect(screen.getByText('Do padrão.')).toBeOnTheScreen();
    expect(
      screen.getByText(
        /Você ainda não mudou os ajustes deste aparelho neste local\. O que mudar aqui vale só para Smart Fit Centro\./u,
      ),
    ).toBeOnTheScreen();
  });

  it('opens straight on the fields with "Altura do banco", "Encosto" and a row for a name of its own', async () => {
    await renderSheet({ shown: NOTHING });

    expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
    expect(screen.getByText('Encosto')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome do ajuste')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor de Altura do banco')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor de Encosto')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor do ajuste')).toBeOnTheScreen();
    // No X on the two offered rows, one on the blank row.
    expect(screen.queryByLabelText('Tirar Altura do banco')).toBeNull();
    expect(screen.queryByLabelText('Tirar Encosto')).toBeNull();
    expect(screen.getByLabelText('Tirar ajuste')).toBeOnTheScreen();
    expect(screen.getByText('Adicionar ajuste')).toBeOnTheScreen();
    expect(screen.getByText('Cancelar')).toBeOnTheScreen();
    expect(screen.getByText('Salvar')).toBeOnTheScreen();
    expect(screen.queryByText('Editar')).toBeNull();
  });

  it('limits the length of the name and of the value, with the dash as placeholder', async () => {
    await renderSheet({ shown: NOTHING });

    expect(screen.getByLabelText('Nome do ajuste').props.maxLength).toBe(30);
    expect(screen.getByLabelText('Valor de Encosto').props.maxLength).toBe(20);
    expect(screen.getByLabelText('Nome do ajuste').props.placeholder).toBe('Nome do ajuste');
    expect(screen.getByLabelText('Valor de Encosto').props.placeholder).toBe('–');
  });

  it('edits a value, removes a row with its X and adds one with "Adicionar ajuste"', async () => {
    const { onSave } = await renderSheet({
      shown: shownOf([seat, back, { name: 'Pegada', value: 'larga' }]),
    });
    await fireEvent.press(screen.getByText('Editar'));

    await fireEvent.changeText(screen.getByLabelText('Valor de Altura do banco'), '5');
    await fireEvent.press(screen.getByLabelText('Tirar Encosto'));
    expect(screen.queryByLabelText('Valor de Encosto')).toBeNull();
    await fireEvent.press(screen.getByText('Adicionar ajuste'));
    await fireEvent.changeText(screen.getByLabelText('Nome do ajuste'), 'Apoio');
    await fireEvent.changeText(screen.getByLabelText('Valor de Apoio'), '3');
    await fireEvent.press(screen.getByText('Salvar'));

    expect(onSave).toHaveBeenCalledWith([
      { name: 'Altura do banco', value: '5' },
      { name: 'Pegada', value: 'larga' },
      { name: 'Apoio', value: '3' },
    ]);
  });

  it('shows no typed text or name of a removed row in the row added after it', async () => {
    await renderSheet({
      shown: shownOf([seat, back, { name: 'Pegada', value: 'larga' }]),
    });
    await fireEvent.press(screen.getByText('Editar'));

    // The last row goes away and the next one added takes its place in the list.
    await fireEvent.changeText(screen.getByLabelText('Valor de Pegada'), 'estreita');
    await fireEvent.press(screen.getByLabelText('Tirar Pegada'));
    await fireEvent.press(screen.getByText('Adicionar ajuste'));

    expect(screen.queryByDisplayValue('estreita')).toBeNull();
    expect(screen.getByLabelText('Nome do ajuste').props.value).toBe('');
    expect(screen.getByLabelText('Valor do ajuste').props.value).toBe('');

    // The same with a row of a name of its own, typed into before it is taken off.
    await fireEvent.changeText(screen.getByLabelText('Nome do ajuste'), 'Apoio');
    await fireEvent.changeText(screen.getByLabelText('Valor de Apoio'), '9');
    await fireEvent.press(screen.getByLabelText('Tirar Apoio'));
    await fireEvent.press(screen.getByText('Adicionar ajuste'));

    expect(screen.queryByDisplayValue('Apoio')).toBeNull();
    expect(screen.queryByDisplayValue('9')).toBeNull();
    expect(screen.getByLabelText('Nome do ajuste').props.value).toBe('');
  });

  it('keeps apart two rows that carry the same name', async () => {
    const { onSave } = await renderSheet({
      shown: shownOf([
        { name: 'Pegada', value: 'larga' },
        { name: 'Pegada', value: 'estreita' },
      ]),
    });
    await fireEvent.press(screen.getByText('Editar'));

    const removes = screen.getAllByLabelText('Tirar Pegada');
    expect(removes).toHaveLength(2);
    await fireEvent.press(removes[1] as (typeof removes)[number]);
    await fireEvent.press(screen.getByText('Salvar'));

    expect(onSave).toHaveBeenCalledWith([{ name: 'Pegada', value: 'larga' }]);
  });

  it('saves and goes back to reading, with the list read again', async () => {
    const onSave = jest.fn(() => true);
    await renderSheet({ onSave, afterSave: shownOf([seat, { name: 'Encosto', value: '3' }]) });
    await fireEvent.press(screen.getByText('Editar'));
    await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '3');

    await fireEvent.press(screen.getByText('Salvar'));

    expect(onSave).toHaveBeenCalledWith([seat, { name: 'Encosto', value: '3' }]);
    expect(screen.getByText('Editar')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
    expect(screen.queryByText('Salvar')).toBeNull();
  });

  it('stays on the fields, with what was typed, when the save fails', async () => {
    const onClose = jest.fn();
    await renderSheet({ onSave: jest.fn(() => false), onClose });
    await fireEvent.press(screen.getByText('Editar'));
    await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '3');

    await fireEvent.press(screen.getByText('Salvar'));

    expect(screen.getByText('Salvar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor de Encosto').props.value).toBe('3');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('goes back to reading on "Cancelar" without saving', async () => {
    const { onSave, onClose } = await renderSheet();
    await fireEvent.press(screen.getByText('Editar'));
    await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '9');

    await fireEvent.press(screen.getByText('Cancelar'));

    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Editar')).toBeOnTheScreen();
    expect(screen.getByText('2')).toBeOnTheScreen();
    expect(screen.queryByText('9')).toBeNull();

    // Editing again starts from the list shown, not from what was given up.
    await fireEvent.press(screen.getByText('Editar'));
    expect(screen.getByLabelText('Valor de Encosto').props.value).toBe('2');
  });

  describe('after the mode changes', () => {
    // "Editar" and "Salvar" (and "Fechar" and "Cancelar") are drawn in the same place: the second tap of a
    // double tap lands on the button that replaced the first.
    it('ignores "Salvar" 100 ms after "Editar", and saves 600 ms after', async () => {
      let now = 50_000;
      footTime.mockImplementation(() => now);
      const { onSave } = await renderSheet();

      await fireEvent.press(screen.getByText('Editar'));
      now += 100;
      await fireEvent.press(screen.getByText('Salvar'));

      expect(onSave).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Valor de Encosto')).toBeOnTheScreen();

      now += ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByText('Salvar'));
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    it('ignores "Fechar" 100 ms after "Cancelar", and closes 600 ms after', async () => {
      let now = 50_000;
      footTime.mockImplementation(() => now);
      const { onClose } = await renderSheet();
      await fireEvent.press(screen.getByText('Editar'));
      now += 2 * ACTION_CHANGE_GUARD_MS;

      await fireEvent.press(screen.getByText('Cancelar'));
      now += 100;
      await fireEvent.press(screen.getByText('Fechar'));

      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByText('Editar')).toBeOnTheScreen();

      now += ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByText('Fechar'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('ignores "Editar" 100 ms after a save that went through, and edits 600 ms after', async () => {
      let now = 50_000;
      footTime.mockImplementation(() => now);
      const { onSave } = await renderSheet();
      await fireEvent.press(screen.getByText('Editar'));
      now += 2 * ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByText('Salvar'));
      expect(onSave).toHaveBeenCalledTimes(1);

      now += 100;
      await fireEvent.press(screen.getByText('Editar'));
      expect(screen.queryByText('Salvar')).toBeNull();

      now += ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByText('Editar'));
      expect(screen.getByText('Salvar')).toBeOnTheScreen();
    });
  });

  it('closes on "Cancelar" when it opened on the fields', async () => {
    const { onSave, onClose } = await renderSheet({ shown: NOTHING });

    await fireEvent.press(screen.getByText('Cancelar'));

    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens to read again each time it is shown', async () => {
    const element = (visible: boolean) => (
      <MachineSettingsSheet
        visible={visible}
        exerciseName="Supino articulado"
        placeName="Smart Fit Centro"
        shown={shownOf([seat, back])}
        onSave={() => true}
        onClose={() => undefined}
      />
    );
    const view = await render(element(true));
    await fireEvent.press(screen.getByText('Editar'));
    expect(screen.getByText('Salvar')).toBeOnTheScreen();

    await view.rerender(element(false));
    await view.rerender(element(true));

    expect(screen.getByText('Editar')).toBeOnTheScreen();
    expect(screen.queryByText('Salvar')).toBeNull();
  });

  it('opens a place left empty to read, empty, with "Fechar" and "Editar" and no "Do padrão"', async () => {
    await renderSheet({ shown: shownOf([], { leftEmpty: true }) });

    expect(screen.getByText('Nenhum ajuste anotado neste local.')).toBeOnTheScreen();
    expect(screen.queryByText('Do padrão.')).toBeNull();
    expect(screen.queryByPlaceholderText('–')).toBeNull();
    expect(screen.getByText('Fechar')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Editar'));

    expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
    expect(screen.getByText('Encosto')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome do ajuste').props.value).toBe('');
    expect(screen.getByLabelText('Valor de Encosto').props.value).toBe('');
  });

  it('goes back to reading, empty, after every setting of a place is removed and saved', async () => {
    const onSave = jest.fn(() => true);
    const onClose = jest.fn();
    await renderSheet({ onSave, onClose, afterSave: shownOf([], { leftEmpty: true }) });
    await fireEvent.press(screen.getByText('Editar'));
    await fireEvent.press(screen.getByLabelText('Tirar Altura do banco'));
    await fireEvent.press(screen.getByLabelText('Tirar Encosto'));

    await fireEvent.press(screen.getByText('Salvar'));

    expect(onSave).toHaveBeenCalledWith([]);
    expect(screen.getByText('Nenhum ajuste anotado neste local.')).toBeOnTheScreen();
    expect(screen.getByText('Editar')).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes after a save that leaves nothing to show and no place left empty', async () => {
    const onClose = jest.fn();
    await renderSheet({ onClose, placeName: null, afterSave: NOTHING });
    await fireEvent.press(screen.getByText('Editar'));
    await fireEvent.press(screen.getByLabelText('Tirar Altura do banco'));
    await fireEvent.press(screen.getByLabelText('Tirar Encosto'));

    await fireEvent.press(screen.getByText('Salvar'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes after saving nothing on a machine with nothing', async () => {
    const onClose = jest.fn();
    await renderSheet({ shown: NOTHING, onClose });

    await fireEvent.press(screen.getByText('Salvar'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('puts "Cancelar" and "Salvar" side by side, with more room above them than between the rows', async () => {
    await renderSheet({ shown: NOTHING });

    const buttons = StyleSheet.flatten(screen.getByTestId('settings-buttons').props.style);
    const rows = StyleSheet.flatten(screen.getByTestId('settings-rows').props.style);
    expect(buttons.flexDirection).toBe('row');
    expect(buttons.marginTop).toBe(spacing.xl);
    expect(rows.gap).toBe(spacing.sm);
    expect(buttons.marginTop).toBeGreaterThan(rows.gap ?? 0);
    const cells = screen.getAllByTestId('settings-button-cell');
    expect(cells).toHaveLength(2);
    for (const cell of cells) expect(StyleSheet.flatten(cell.props.style).flex).toBe(1);
  });

  it('puts "Fechar" and "Editar" side by side', async () => {
    await renderSheet();

    const buttons = StyleSheet.flatten(screen.getByTestId('settings-buttons').props.style);
    expect(buttons.flexDirection).toBe('row');
    const cells = screen.getAllByTestId('settings-button-cell');
    expect(cells).toHaveLength(2);
    for (const cell of cells) expect(StyleSheet.flatten(cell.props.style).flex).toBe(1);
  });

  describe('the keyboard of a value field', () => {
    it('is numeric for "Altura do banco" and "Encosto", and the text one for any other setting', async () => {
      await renderSheet({ shown: shownOf([seat, back, { name: 'Pino', value: '3' }]) });
      await fireEvent.press(screen.getByText('Editar'));

      expect(screen.getByLabelText('Valor de Altura do banco').props.keyboardType).toBe(
        'decimal-pad',
      );
      expect(screen.getByLabelText('Valor de Encosto').props.keyboardType).toBe('decimal-pad');
      expect(screen.getByLabelText('Valor de Pino').props.keyboardType).toBeUndefined();
    });

    it('is numeric on the offered rows when a machine with nothing noted opens on the fields', async () => {
      await renderSheet({ shown: NOTHING });

      expect(screen.getByLabelText('Valor de Altura do banco').props.keyboardType).toBe(
        'decimal-pad',
      );
      expect(screen.getByLabelText('Valor de Encosto').props.keyboardType).toBe('decimal-pad');
      expect(screen.getByLabelText('Valor do ajuste').props.keyboardType).toBeUndefined();
    });

    it('ignores case, accents and spaces at the ends in a name the person typed, and follows a rename', async () => {
      await renderSheet({ shown: NOTHING });
      const name = screen.getByLabelText('Nome do ajuste');

      await fireEvent.changeText(name, '  ENCOSTO ');
      expect(screen.getByLabelText('Valor de ENCOSTO').props.keyboardType).toBe('decimal-pad');

      await fireEvent.changeText(name, 'Pino');
      expect(screen.getByLabelText('Valor de Pino').props.keyboardType).toBeUndefined();

      await fireEvent.changeText(name, 'altura do banco');
      expect(screen.getByLabelText('Valor de altura do banco').props.keyboardType).toBe(
        'decimal-pad',
      );
    });

    it('leaves the name fields on the text keyboard and stores what was typed as typed', async () => {
      const { onSave } = await renderSheet({ shown: NOTHING });

      expect(screen.getByLabelText('Nome do ajuste').props.keyboardType).toBeUndefined();
      await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '3,5');
      await fireEvent.press(screen.getByText('Salvar'));

      expect(onSave).toHaveBeenCalledWith([{ name: 'Encosto', value: '3,5' }]);
    });
  });

  it('draws the value fields 86 wide and centred, and "Adicionar ajuste" in the accent', async () => {
    await renderSheet({ shown: NOTHING });

    const field = StyleSheet.flatten(screen.getByLabelText('Valor de Encosto').props.style);
    expect(field.width).toBe(86);
    expect(field.textAlign).toBe('center');
    expect(StyleSheet.flatten(screen.getByText('Adicionar ajuste').props.style).color).toBe(
      colors.accent,
    );
  });

  it('draws the fields recessed like the text fields, with the accent border while focused (mockup 176)', async () => {
    await renderSheet({ shown: NOTHING });

    const input = screen.getByLabelText('Valor de Encosto');
    expect(StyleSheet.flatten(input.props.style)).toMatchObject({
      backgroundColor: colors.surface0,
      borderColor: colors.line1,
    });
    await fireEvent(input, 'focus');
    expect(StyleSheet.flatten(screen.getByLabelText('Valor de Encosto').props.style)).toMatchObject(
      { borderColor: colors.accent },
    );
    expect(StyleSheet.flatten(screen.getByLabelText('Nome do ajuste').props.style)).toMatchObject({
      backgroundColor: colors.surface0,
      borderColor: colors.line1,
    });
  });

  it('shows the error toast over the sheet, at the top, when the save fails, keeping what was typed', async () => {
    const db = seededDb();
    const place = createPlace(db, 'Smart Fit Centro').id;
    const { onClose } = await renderWithHook(db, place);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(machineSettingsRepository, 'saveMachineSettings').mockImplementation(() => {
      throw new Error('disk full');
    });
    await fireEvent.changeText(screen.getByLabelText('Valor de Altura do banco'), '4');

    await fireEvent.press(screen.getByText('Salvar'));

    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(screen.getByTestId('toast').props['data-kind']).toBe('error');
    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    const host =
      StyleSheet.flatten(screen.getByTestId('toast-host').props.style as ViewStyle) ?? {};
    expect(host.top).toBeDefined();
    expect(host.bottom).toBeUndefined();
    expect(screen.getByLabelText('Valor de Altura do banco').props.value).toBe('4');
    expect(onClose).not.toHaveBeenCalled();
    expect(listErrors(db)[0]).toMatchObject({
      screen: 'Teste',
      action: 'gravar os ajustes do aparelho',
      message: 'disk full',
    });
  });

  describe('the first save on a machine with nothing noted', () => {
    it('shows the new list to read, through the real hook, and does not close', async () => {
      const db = seededDb();
      const place = createPlace(db, 'Smart Fit Centro').id;
      const { onClose } = await renderWithHook(db, place);
      expect(screen.getByText('Salvar')).toBeOnTheScreen();

      await fireEvent.changeText(screen.getByLabelText('Valor de Altura do banco'), '4');
      await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '2');
      await fireEvent.press(screen.getByText('Salvar'));

      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByText('Editar')).toBeOnTheScreen();
      expect(screen.queryByText('Salvar')).toBeNull();
      expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
      expect(screen.getByText('4')).toBeOnTheScreen();
      expect(screen.getByText('Encosto')).toBeOnTheScreen();
      expect(screen.getByText('2')).toBeOnTheScreen();
      expect(screen.queryByText('Nenhum ajuste anotado neste local.')).toBeNull();
    });

    it('shows the new list to read when the screen refreshes one render after the save', async () => {
      const afterSave = shownOf([seat, back]);
      const { onClose } = await renderSheet({ shown: NOTHING, afterSave, late: true });
      await fireEvent.changeText(screen.getByLabelText('Valor de Altura do banco'), '4');
      await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '2');

      await fireEvent.press(screen.getByText('Salvar'));

      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByText('Editar')).toBeOnTheScreen();
      expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
      expect(screen.getByText('4')).toBeOnTheScreen();
      expect(screen.getByText('Encosto')).toBeOnTheScreen();
      expect(screen.getByText('2')).toBeOnTheScreen();
      expect(screen.queryByText('Nenhum ajuste anotado neste local.')).toBeNull();
    });

    it('still closes when nothing was typed and the screen refreshes late', async () => {
      const onClose = jest.fn();
      await renderSheet({ shown: NOTHING, onClose, afterSave: NOTHING, late: true });

      await fireEvent.press(screen.getByText('Salvar'));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('goes back to reading, not out of the sheet, on "Cancelar" after a save from the fields', async () => {
    const onClose = jest.fn();
    await renderSheet({ shown: NOTHING, onClose, afterSave: shownOf([seat, back]) });
    await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '2');
    await fireEvent.press(screen.getByText('Salvar'));
    expect(screen.getByText('Editar')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Editar'));
    await fireEvent.press(screen.getByText('Cancelar'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Editar')).toBeOnTheScreen();
    expect(screen.queryByText('Salvar')).toBeNull();
  });

  it('gives the X at least 40 dp of width inside the row, at the right, without hitSlop', async () => {
    await renderSheet({ shown: NOTHING });

    const remove = screen.getByLabelText('Tirar ajuste');
    const style = StyleSheet.flatten(remove.props.style);
    expect(style.width).toBeGreaterThanOrEqual(40);
    expect(style.alignItems).toBe('flex-end');
    expect(remove.props.hitSlop).toBeUndefined();
  });

  it('keeps a 320 dp wide list holding the fields, the X and the gaps, with room left for the name', async () => {
    await renderSheet({ shown: NOTHING });

    const remove = StyleSheet.flatten(screen.getByLabelText('Tirar ajuste').props.style);
    const value = StyleSheet.flatten(screen.getByLabelText('Valor de Encosto').props.style);
    const gaps = 2 * spacing.sm;
    const left = 320 - (value.width as number) - (remove.width as number) - gaps;
    expect(left).toBeGreaterThanOrEqual(150);
    expect(StyleSheet.flatten(screen.getByLabelText('Nome do ajuste').props.style).flex).toBe(1);
  });

  it('right-aligns a value that wraps', async () => {
    await renderSheet({ shown: shownOf([{ name: 'Pegada', value: 'larga com os cotovelos' }]) });

    const style = StyleSheet.flatten(screen.getByText('larga com os cotovelos').props.style);
    expect(style.textAlign).toBe('right');
  });

  describe('with the keyboard open', () => {
    // Jest's Keyboard has no `emit`: capture the listeners the sheet registers and call them.
    const handlers: Record<string, (event: unknown) => void> = {};
    beforeEach(() => {
      jest.spyOn(Keyboard, 'addListener').mockImplementation((name, handler) => {
        handlers[name] = handler as (event: unknown) => void;
        return { remove: jest.fn() };
      });
    });

    it('lifts the sheet above the keyboard', async () => {
      await renderSheet({ shown: NOTHING });
      const sheet = () =>
        StyleSheet.flatten(screen.getByTestId('machine-settings-sheet').props.style);
      const closed = sheet().paddingBottom as number;

      await act(() => handlers.keyboardDidShow?.({ endCoordinates: { height: 300 } }));
      expect(sheet().paddingBottom).toBe(closed + 300);

      await act(() => handlers.keyboardDidHide?.({}));
      expect(sheet().paddingBottom).toBe(closed);
    });
  });
});

describe('MachineSettingsSheet opened on the fields', () => {
  function renderOnFields(shown: ShownSettings, onSave = jest.fn(() => true), onClose = jest.fn()) {
    return {
      onSave,
      onClose,
      view: render(
        <MachineSettingsSheet
          visible
          opensOnFields
          exerciseName="Supino articulado"
          placeName="Smart Fit Centro"
          shown={shown}
          onSave={onSave}
          onClose={onClose}
        />,
      ),
    };
  }

  it('opens on the fields when asked, even with settings to show, and closes on "Cancelar"', async () => {
    const { onClose, view } = renderOnFields(shownOf([seat, back]));
    await view;
    expect(screen.getByLabelText('Valor de Altura do banco').props.value).toBe('4');
    expect(screen.getByLabelText('Valor de Encosto').props.value).toBe('2');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens a place left empty on the offered fields when asked', async () => {
    const { view } = renderOnFields(shownOf([], { leftEmpty: true }));
    await view;
    expect(screen.getByLabelText('Valor de Altura do banco').props.value).toBe('');
    expect(screen.getByLabelText('Valor de Encosto').props.value).toBe('');
    expect(screen.queryByText('Nenhum ajuste anotado neste local.')).not.toBeOnTheScreen();
  });

  it('closes after a save when it opened on the fields', async () => {
    const { onSave, onClose, view } = renderOnFields(shownOf([seat, back]));
    await view;
    await fireEvent.changeText(screen.getByLabelText('Valor de Altura do banco'), '6');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).toHaveBeenCalledWith([
      { name: 'Altura do banco', value: '6' },
      { name: 'Encosto', value: '2' },
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
