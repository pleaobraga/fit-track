import { fireEvent, screen, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import { getSettings, updateSettings } from '@/db/repositories/settings';
import { formatErrorLog, listErrors, recordError } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';

import SettingsScreen from './SettingsScreen';
import appConfig from '../../../app.json';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

const setStringAsync = jest.mocked(Clipboard.setStringAsync);

beforeEach(() => {
  setStringAsync.mockReset();
  setStringAsync.mockResolvedValue(true);
});

describe('SettingsScreen', () => {
  it('shows the current values', async () => {
    await renderWithProviders(<SettingsScreen />);

    // At the height of the titles of the other tabs: 16 dp from the top (mockup 160, D22).
    expect(screen.getByText('Configurações')).toHaveStyle({ paddingTop: 16 });
    expect(screen.getByText('Tempo por série')).toBeOnTheScreen();
    expect(screen.getByText('1 min')).toBeOnTheScreen();
    expect(screen.getByText('Descanso padrão')).toBeOnTheScreen();
    expect(screen.getByText('02:00')).toBeOnTheScreen();
    expect(screen.getByText('Passo da carga')).toBeOnTheScreen();
    expect(screen.getByText('2,5 kg')).toBeOnTheScreen();
    expect(screen.getByText('Tema')).toBeOnTheScreen();
    expect(screen.getByText('Oceano')).toBeOnTheScreen();
    expect(screen.getByText('Versão do app')).toBeOnTheScreen();
    // The version on the screen is the one in app.json, whatever it is.
    expect(screen.getByText(appConfig.expo.version)).toBeOnTheScreen();
  });

  it('shows the values stored in the database', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);
    expect(getSettings(db).secondsPerSet).toBe(60);
  });

  it('offers the exact options of each setting', async () => {
    await renderWithProviders(<SettingsScreen />);

    const optionsOf = async (row: string) => {
      await fireEvent.press(screen.getByText(row));
      const options = screen
        .getAllByRole('radio')
        .map((option) => within(option).getByText(/.+/).props.children as string);
      await fireEvent.press(screen.getByText('Cancelar'));
      return options;
    };

    expect(await optionsOf('Tempo por série')).toEqual([
      '30 s',
      '45 s',
      '1 min',
      '1 min 30 s',
      '2 min',
    ]);
    expect(await optionsOf('Descanso padrão')).toEqual([
      '01:00',
      '01:30',
      '02:00',
      '02:30',
      '03:00',
    ]);
    expect(await optionsOf('Passo da carga')).toEqual([
      '0,5 kg',
      '1 kg',
      '2 kg',
      '2,5 kg',
      '5 kg',
      '10 kg',
    ]);
  });

  it('chooses a load step of 10 kg and shows it after the screen is opened again', async () => {
    const { db, unmount } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Passo da carga'));
    await fireEvent.press(screen.getByText('10 kg'));

    expect(getSettings(db).loadStepGrams).toBe(10000);
    expect(screen.getByText('10 kg')).toBeOnTheScreen();
    await unmount();

    await renderWithProviders(<SettingsScreen />, { db });
    expect(screen.getByText('10 kg')).toBeOnTheScreen();
    expect(screen.queryByText('2,5 kg')).not.toBeOnTheScreen();
  });

  it('changes the load step', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Passo da carga'));
    await fireEvent.press(screen.getByText('1 kg'));

    expect(getSettings(db).loadStepGrams).toBe(1000);
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
    expect(screen.getByText('1 kg')).toBeOnTheScreen();
    expect(screen.queryByText('2,5 kg')).not.toBeOnTheScreen();
  });

  it('changes the time per set and the default rest', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Tempo por série'));
    await fireEvent.press(screen.getByText('1 min 30 s'));
    await fireEvent.press(screen.getByText('Descanso padrão'));
    await fireEvent.press(screen.getByText('03:00'));

    const stored = getSettings(db);
    expect(stored.secondsPerSet).toBe(90);
    expect(stored.defaultRestSeconds).toBe(180);
    expect(stored.loadStepGrams).toBe(2500);
  });

  it('writes a default rest that is not on the list as 00:45', async () => {
    const db = seededDb();
    updateSettings(db, { defaultRestSeconds: 45 });
    await renderWithProviders(<SettingsScreen />, { db });

    expect(screen.getByText('00:45')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Descanso padrão'));
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked());
  });

  it('says "Configuração salva" after a setting changes', async () => {
    await renderWithProviders(<SettingsScreen />);
    expect(screen.queryByText('Configuração salva')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Passo da carga'));
    await fireEvent.press(screen.getByText('1 kg'));

    expect(screen.getByText('Configuração salva')).toBeOnTheScreen();
    expect(screen.getByTestId('toast-icon', { includeHiddenElements: true }).props.className).toBe(
      'lucide lucide-check',
    );
  });

  it('keeps the old value and reports the error when saving fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { db } = await renderWithProviders(<SettingsScreen />);
    jest.spyOn(db, 'transaction').mockImplementation(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByText('Passo da carga'));
    await fireEvent.press(screen.getByText('1 kg'));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(screen.queryByText('Configuração salva')).not.toBeOnTheScreen();
    expect(screen.getByText('2,5 kg')).toBeOnTheScreen();
    consoleError.mockRestore();
  });

  it('reports a failed setting change through the shared hook', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { db } = await renderWithProviders(<SettingsScreen />);
    // Only the first write fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByText('Passo da carga'));
    await fireEvent.press(screen.getByText('1 kg'));

    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Configurações',
      action: 'salvar ajuste',
    });
    expect(getSettings(db).loadStepGrams).toBe(2500);

    // The same change goes through the next time.
    await fireEvent.press(screen.getByText('Passo da carga'));
    await fireEvent.press(screen.getByText('1 kg'));
    expect(getSettings(db).loadStepGrams).toBe(1000);
    consoleError.mockRestore();
  });

  it('copies the error log', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);
    recordError(db, new Error('something broke'), { screen: 'Hoje', action: 'abrir' });

    await fireEvent.press(screen.getByText('Registro de erros'));

    expect(setStringAsync).toHaveBeenCalledTimes(1);
    expect(setStringAsync).toHaveBeenCalledWith(formatErrorLog(listErrors(db)));
    expect(setStringAsync.mock.calls[0]?.[0]).toContain('something broke');
    expect(await screen.findByText('Registro copiado')).toBeOnTheScreen();
  });

  it('reports the error when the copy fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    setStringAsync.mockRejectedValue(new Error('clipboard unavailable'));
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Registro de erros'));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(screen.queryByText('Registro copiado')).not.toBeOnTheScreen();
    expect(listErrors(db)[0]?.message).toBe('clipboard unavailable');
    consoleError.mockRestore();
  });

  it('says there is no backup yet', async () => {
    await renderWithProviders(<SettingsScreen />);
    expect(
      screen.getByText(
        'Seus dados ficam só neste aparelho. Ainda não há backup: se o celular for perdido ou restaurado, o histórico vai junto.',
      ),
    ).toBeOnTheScreen();
  });

  it('switches the theme live and keeps the choice after reopening', async () => {
    const { db, unmount } = await renderWithProviders(<SettingsScreen />);

    expect(screen.getByTestId('screen-safe-area')).toHaveStyle({ backgroundColor: '#07131A' });

    await fireEvent.press(screen.getByText('Tema'));
    expect(screen.getByText('azul-marinho com turquesa')).toBeOnTheScreen();
    expect(screen.getByText('preto com amarelo')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Clássico'));

    expect(getSettings(db).theme).toBe('classic');
    expect(screen.getByText('Clássico')).toBeOnTheScreen();
    expect(screen.getByTestId('screen-safe-area')).toHaveStyle({ backgroundColor: '#000000' });
    expect(screen.getByText('Configuração salva')).toBeOnTheScreen();
    await unmount();

    await renderWithProviders(<SettingsScreen />, { db });
    expect(screen.getByText('Clássico')).toBeOnTheScreen();
    expect(screen.getByTestId('screen-safe-area')).toHaveStyle({ backgroundColor: '#000000' });
  });

  it('renders as a tab with its title and no back button', async () => {
    await renderWithProviders(<SettingsScreen />);
    expect(screen.getByText('Configurações')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeOnTheScreen();
  });
});
