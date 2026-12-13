import { fireEvent, screen, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import { recordSentToComputer } from '@/db/repositories/computer';
import { getSettings, updateSettings } from '@/db/repositories/settings';
import { formatErrorLog, listErrors, recordError } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';

import SettingsScreen from './SettingsScreen';
import appConfig from '../../../app.json';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: jest.fn() }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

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
    // Written on the clock like the default rest (mockup 175).
    expect(screen.getByText('01:00')).toBeOnTheScreen();
    expect(screen.getByText('Descanso padrão')).toBeOnTheScreen();
    expect(screen.getByText('02:00')).toBeOnTheScreen();
    // Name, line and icon of mockups 172 and 173 (G2).
    expect(screen.getByText('Incremento da carga')).toBeOnTheScreen();
    expect(screen.getByText('quanto cada + e − soma ou tira')).toBeOnTheScreen();
    expect(
      screen.getByTestId('setting-icon-diff', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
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
      '00:30',
      '00:45',
      '01:00',
      '01:30',
      '02:00',
    ]);
    expect(await optionsOf('Descanso padrão')).toEqual([
      '01:00',
      '01:30',
      '02:00',
      '02:30',
      '03:00',
    ]);
    expect(await optionsOf('Incremento da carga')).toEqual([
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

    await fireEvent.press(screen.getByText('Incremento da carga'));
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

    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByText('1 kg'));

    expect(getSettings(db).loadStepGrams).toBe(1000);
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
    expect(screen.getByText('1 kg')).toBeOnTheScreen();
    expect(screen.queryByText('2,5 kg')).not.toBeOnTheScreen();
  });

  it('changes the time per set and the default rest', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Tempo por série'));
    await fireEvent.press(screen.getByText('01:30'));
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
    // The value off the list is the one checked, as "Outro valor" (mockup 175).
    expect(screen.getByRole('button', { name: 'Outro valor · 00:45' })).toHaveProp(
      'accessibilityState',
      { checked: true },
    );
  });

  it('ends each of the three sheets with "Outro valor"', async () => {
    await renderWithProviders(<SettingsScreen />);

    for (const row of ['Tempo por série', 'Descanso padrão', 'Incremento da carga']) {
      await fireEvent.press(screen.getByText(row));
      const other = screen.getByRole('button', { name: 'Outro valor' });
      expect(other).toHaveProp('accessibilityState', { checked: false });
      expect(
        screen.getByTestId('option-icon-edit', { includeHiddenElements: true }),
      ).toBeOnTheScreen();
      await fireEvent.press(screen.getByText('Cancelar'));
    }
  });

  it('takes a load increment with two decimals, only there (user, 07/12/2026)', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByRole('button', { name: 'Outro valor' }));
    for (const key of ['1', 'Vírgula', '2', '5', '9']) {
      await fireEvent.press(screen.getByRole('button', { name: key }));
    }
    // A third decimal is not taken.
    expect(screen.getByTestId('edit-number')).toHaveTextContent('1,25');
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

    expect(getSettings(db).loadStepGrams).toBe(1250);
    expect(screen.getByText('1,25 kg')).toBeOnTheScreen();

    // It opens again as it was typed.
    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByRole('button', { name: 'Outro valor · 1,25 kg' }));
    expect(screen.getByTestId('edit-number')).toHaveTextContent('1,25');
  });

  it('types a load increment of its own and shows it checked as "Outro valor"', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByRole('button', { name: 'Outro valor' }));

    // The app's number editor, named for the setting, without the − and + buttons (mockup 174).
    expect(screen.getByText('outro valor')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Aumentar carga' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Diminuir carga' })).not.toBeOnTheScreen();
    expect(screen.getByTestId('edit-number')).toHaveTextContent('2,5');

    await fireEvent.press(screen.getByRole('button', { name: '1' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Vírgula' }));
    await fireEvent.press(screen.getByRole('button', { name: '5' }));
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

    expect(getSettings(db).loadStepGrams).toBe(1500);
    expect(screen.queryByTestId('edit-number')).not.toBeOnTheScreen();
    expect(screen.getByText('1,5 kg')).toBeOnTheScreen();
    expect(screen.getByText('Configuração salva')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Incremento da carga'));
    expect(screen.getByRole('button', { name: 'Outro valor · 1,5 kg' })).toHaveProp(
      'accessibilityState',
      { checked: true },
    );
    screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked());
  });

  it('does not take a load increment of zero', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByRole('button', { name: 'Outro valor' }));
    await fireEvent.press(screen.getByRole('button', { name: '0' }));
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

    expect(getSettings(db).loadStepGrams).toBe(2500);
    expect(screen.getByTestId('edit-number')).toHaveTextContent('0');
  });

  it('types a default rest of its own on the clock', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Descanso padrão'));
    await fireEvent.press(screen.getByRole('button', { name: 'Outro valor' }));
    for (const key of ['1', '4', '5']) {
      await fireEvent.press(screen.getByRole('button', { name: key }));
    }
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

    expect(getSettings(db).defaultRestSeconds).toBe(105);
    expect(screen.getByText('01:45')).toBeOnTheScreen();
  });

  it('types a time per set of its own', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Tempo por série'));
    await fireEvent.press(screen.getByRole('button', { name: 'Outro valor' }));
    for (const key of ['4', '0']) {
      await fireEvent.press(screen.getByRole('button', { name: key }));
    }
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

    expect(getSettings(db).secondsPerSet).toBe(40);
    expect(screen.getByText('00:40')).toBeOnTheScreen();
  });

  it('leaves the typed value behind when going back', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByRole('button', { name: 'Outro valor' }));
    await fireEvent.press(screen.getByRole('button', { name: '7' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar sem guardar' }));

    expect(getSettings(db).loadStepGrams).toBe(2500);
    expect(screen.queryByTestId('edit-number')).not.toBeOnTheScreen();
    expect(screen.getByText('2,5 kg')).toBeOnTheScreen();
    expect(screen.queryByText('Configuração salva')).not.toBeOnTheScreen();
  });

  it('says "Configuração salva" after a setting changes', async () => {
    await renderWithProviders(<SettingsScreen />);
    expect(screen.queryByText('Configuração salva')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Incremento da carga'));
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

    await fireEvent.press(screen.getByText('Incremento da carga'));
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

    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByText('1 kg'));

    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Configurações',
      action: 'salvar ajuste',
    });
    expect(getSettings(db).loadStepGrams).toBe(2500);

    // The same change goes through the next time.
    await fireEvent.press(screen.getByText('Incremento da carga'));
    await fireEvent.press(screen.getByText('1 kg'));
    expect(getSettings(db).loadStepGrams).toBe(1000);
    consoleError.mockRestore();
  });

  it('copies the error log', async () => {
    const { db } = await renderWithProviders(<SettingsScreen />);
    recordError(db, new Error('something broke'), { screen: 'Treinos', action: 'abrir' });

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

  it('says the data stay here and on the linked computer, with no backup (280 Tela 1)', async () => {
    await renderWithProviders(<SettingsScreen />);
    expect(
      screen.getByText(
        'Seus dados ficam só aqui e no computador que você ligar. Sem backup: se o celular for perdido, o histórico vai junto.',
      ),
    ).toBeOnTheScreen();
  });

  it('has the Computador section, with when the data last went (280 Tela 1)', async () => {
    const { db, unmount } = await renderWithProviders(<SettingsScreen />);
    expect(screen.getByText('Computador')).toBeOnTheScreen();
    expect(screen.getByText('Ligar ao computador')).toBeOnTheScreen();
    expect(screen.getByText('ver os treinos em tela grande')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Ligar ao computador'));
    expect(mockPush).toHaveBeenCalledWith('/ligar');
    await unmount();

    recordSentToComputer(db, new Date(2026, 11, 12, 14, 53).getTime());
    await renderWithProviders(<SettingsScreen />, { db });
    expect(screen.getByText('dados mandados em 12/12, 14:53')).toBeOnTheScreen();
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

describe('SettingsScreen › Pausa curta (mockup 237 · opção 2)', () => {
  const row = () => screen.getByText('Pausa curta');

  it('is a row of TREINO with its hint and no value', async () => {
    await renderWithProviders(<SettingsScreen />, { db: seededDb() });
    expect(screen.getByText('rest-pause, myo-reps e cluster')).toBeOnTheScreen();
    expect(screen.queryByText(/^\d+ s$/)).not.toBeOnTheScreen();
    expect(row()).toBeOnTheScreen();
  });

  it('stores the three on "Pronto"', async () => {
    const db = seededDb();
    const before = getSettings(db);
    await renderWithProviders(<SettingsScreen />, { db });
    await fireEvent.press(row());
    expect(
      screen.getByText('O tempo entre as partes de uma série, por técnica.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('entre as mini-séries')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Mais 5 segundos em Rest-pause' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pronto' }));
    expect(getSettings(db)).toMatchObject({
      restPauseSeconds: before.restPauseSeconds + 5,
      myoRepsSeconds: before.myoRepsSeconds,
      clusterSeconds: before.clusterSeconds,
    });
  });

  it('stops − at 5 s', async () => {
    const db = seededDb();
    updateSettings(db, { clusterSeconds: 10 });
    await renderWithProviders(<SettingsScreen />, { db });
    await fireEvent.press(row());
    const minus = screen.getByRole('button', { name: 'Menos 5 segundos em Cluster' });
    await fireEvent.press(minus);
    expect(within(screen.getByTestId('pause-row-cluster')).getByText('5 s')).toBeOnTheScreen();
    expect(minus).toBeDisabled();
  });

  it('stores nothing when closed by the backdrop', async () => {
    const db = seededDb();
    const before = getSettings(db);
    await renderWithProviders(<SettingsScreen />, { db });
    await fireEvent.press(row());
    await fireEvent.press(screen.getByRole('button', { name: 'Mais 5 segundos em Myo-reps' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(getSettings(db).myoRepsSeconds).toBe(before.myoRepsSeconds);
    await fireEvent.press(row());
    expect(
      within(screen.getByTestId('pause-row-myo_reps')).getByText(`${before.myoRepsSeconds} s`),
    ).toBeOnTheScreen();
  });
});
