import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { sql } from 'drizzle-orm';
import { Linking } from 'react-native';

import { upsertActivities } from '@/db/repositories/garmin';
import { getGarminState, updateGarminState } from '@/db/repositories/garminState';
import { createTestDb } from '@/db/testing/createTestDb';
import { activityRow } from '@/db/testing/garmin';
import { todayIsoDate } from '@/domain/dates';
import { addDays } from '@/domain/planning/calendar';
import { readKey, saveKey } from '@/garmin/keyStore';
import { isSyncRunning } from '@/garmin/sync';
import {
  resetGarminConnectedForTests,
  setFastGarminClientsForTests,
} from '@/garmin/useGarminState';
import { clearSecureStore } from '@/testing/secureStore';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { GARMIN_KEY_PAGE } from './GarminConnect';
import GarminScreen from './GarminScreen';
import SettingsScreen from './SettingsScreen';

const KEY = 'invented-0123456789-abcdefghijklmnop-wxyz';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn(), setStringAsync: jest.fn() }));

/** Garmin's answers: the token request answers `token`; every GET answers an empty list. */
const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }));

function answer(status: number, body = '') {
  return { status, text: async () => body, arrayBuffer: async () => new ArrayBuffer(0) };
}

beforeAll(() => setFastGarminClientsForTests());

beforeEach(() => {
  clearSecureStore();
  resetGarminConnectedForTests();
  mockPush.mockReset();
  mockBack.mockReset();
  mockFetch.mockReset();
  mockParams = {};
  jest.mocked(Clipboard.getStringAsync).mockResolvedValue(`  ${KEY}\n`);
});

async function pasteAndChoose(validity = '1 ano') {
  await fireEvent.press(screen.getByLabelText('Colar a chave'));
  await waitFor(() => expect(screen.getByText(/•+wxyz/)).toBeOnTheScreen());
  await fireEvent.press(screen.getByText(validity));
}

function renderedText(json: unknown): string {
  return JSON.stringify(json);
}

describe('the Garmin row of Configurações', () => {
  it('says desligado with no key, and opens the Garmin screen', async () => {
    await renderWithProviders(<SettingsScreen />);
    expect(screen.getByText('Relógio')).toBeOnTheScreen();
    expect(screen.getByText('dados do relógio')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByText('desligado')).toBeOnTheScreen());
    await fireEvent.press(screen.getByText('Garmin'));
    expect(mockPush).toHaveBeenCalledWith('/settings/garmin');
  });

  it('puts a refused key and the last week under the name, in place of the hint', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    updateGarminState(db, { lastReason: 'refused', lastOkAt: Date.now() });
    const first = await renderWithProviders(<SettingsScreen />, { db });
    await waitFor(() => expect(screen.getByText('a Garmin não aceitou a chave')).toBeOnTheScreen());
    expect(screen.queryByText('dados do relógio')).toBeNull();
    expect(screen.queryByText(/^hoje, /)).toBeNull();
    await first.unmount();

    updateGarminState(db, { lastReason: 'ok', keyEndsOn: addDays(todayIsoDate(), 6) });
    await renderWithProviders(<SettingsScreen />, { db });
    await waitFor(() => expect(screen.getByText('a chave vence em 6 dias')).toBeOnTheScreen());
    expect(screen.queryByText('dados do relógio')).toBeNull();
    expect(screen.queryByText(/^hoje, /)).toBeNull();
  });
});

describe('connecting to Garmin', () => {
  it('opens the page of the key in Garmin Connect', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithProviders(<GarminScreen />);
    await waitFor(() => expect(screen.getByText('Traga os dados do relógio')).toBeOnTheScreen());
    expect(
      screen.getByText(
        'Sono, recuperação, batimento e calorias dos treinos, da sua conta do Garmin Connect.',
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Abrir o Garmin Connect'));
    expect(open).toHaveBeenCalledWith(GARMIN_KEY_PAGE);
  });

  it('keeps the button off until a key is pasted and a validity chosen', async () => {
    await renderWithProviders(<GarminScreen />);
    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    expect(screen.getByTestId('garmin-connect')).toBeDisabled();
    await fireEvent.press(screen.getByLabelText('Colar a chave'));
    await waitFor(() => expect(screen.getByText(/•+wxyz/)).toBeOnTheScreen());
    expect(screen.getByTestId('garmin-connect')).toBeDisabled();
    await fireEvent.press(screen.getByText('90 dias'));
    expect(screen.getByTestId('garmin-connect')).toBeEnabled();
  });

  it('never renders the whole key', async () => {
    const { toJSON } = await renderWithProviders(<GarminScreen />);
    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    await pasteAndChoose();
    expect(renderedText(toJSON())).not.toContain(KEY);
    expect(renderedText(toJSON())).not.toContain(KEY.slice(0, 12));
  });

  it('saves an accepted key and its end date, and shows the connected screen', async () => {
    mockFetch.mockImplementation(async (url: string) =>
      url.endsWith('/token') ? answer(200, 'a.b.c') : answer(200, '[]'),
    );
    const { db } = await renderWithProviders(<GarminScreen />);
    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    await pasteAndChoose('30 dias');
    await fireEvent.press(screen.getByTestId('garmin-connect'));

    await waitFor(() => expect(screen.getByText('Ligado ao Garmin')).toBeOnTheScreen());
    const end = addDays(todayIsoDate(), 30);
    const [y, m, d] = end.split('-');
    expect(screen.getByText(`a chave vale até ${d}/${m}/${y}`)).toBeOnTheScreen();
    expect(await readKey()).toBe(KEY);
    expect(getGarminState(db)).toMatchObject({ validityDays: 30, keyEndsOn: end });
    expect(
      screen.getByText(/O app só busca quando você toca em Atualizar e, uma vez por dia/),
    ).toBeOnTheScreen();
    // The first sync uses the access that checked the key: one token request in all.
    await waitFor(() => expect(getGarminState(db).lastReason).toBe('ok'));
    await waitFor(() => expect(isSyncRunning()).toBe(false));
    expect(mockFetch.mock.calls.filter(([url]) => String(url).endsWith('/token'))).toHaveLength(1);
  });

  it('shows the red toast with "Copiar log" when the first sync gets an unexpected answer', async () => {
    mockFetch.mockImplementation(async (url: string) =>
      url.endsWith('/token') ? answer(200, 'a.b.c') : answer(406),
    );
    await renderWithProviders(<GarminScreen />);
    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    await pasteAndChoose();
    await fireEvent.press(screen.getByTestId('garmin-connect'));
    await waitFor(() => expect(screen.getByText('Não deu para atualizar.')).toBeOnTheScreen());
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
    expect(screen.queryByText('Dados do relógio atualizados.')).toBeNull();
  });

  it('saves nothing when Garmin refuses the key, and says so', async () => {
    mockFetch.mockResolvedValue(answer(401));
    const { db } = await renderWithProviders(<GarminScreen />);
    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    await pasteAndChoose();
    await fireEvent.press(screen.getByTestId('garmin-connect'));
    await waitFor(() =>
      expect(
        screen.getByText('A Garmin não aceitou esta chave. Confira se copiou inteira.'),
      ).toBeOnTheScreen(),
    );
    expect(await readKey()).toBeNull();
    expect(getGarminState(db).connectedAt).toBeNull();
  });

  it('says there is no internet when the request fails', async () => {
    mockFetch.mockRejectedValue(new Error('network'));
    await renderWithProviders(<GarminScreen />);
    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    await pasteAndChoose();
    await fireEvent.press(screen.getByTestId('garmin-connect'));
    await waitFor(() =>
      expect(
        screen.getByText('Sem internet agora. Tente de novo quando estiver conectado.'),
      ).toBeOnTheScreen(),
    );
    expect(await readKey()).toBeNull();
  });
});

describe('the connected screen', () => {
  it('counts the workouts with the watch and makes no request on opening', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    db.run(sql`INSERT INTO routines (id, created_at, updated_at, name, rest_seconds,
      recurrence_type, rest_days, start_date, sort_order, current_version)
      VALUES ('r', 0, 0, 'Ficha A', 60, 'rest_days', 1, '2026-11-01', 0, 1)`);
    const now = Date.now();
    db.run(sql`INSERT INTO workouts (id, created_at, updated_at, routine_id, routine_name,
      routine_version, variation_index, variation_label, variation_count, rest_seconds,
      estimated_seconds, status, date, started_at, ended_at, segment_started_at, times_known)
      VALUES ('w', 0, 0, 'r', 'Ficha A', 1, 0, 'A', 1, 60, 3600, 'completed', ${todayIsoDate()},
      ${now - 7_200_000}, ${now - 3_600_000}, ${now - 7_200_000}, 1)`);
    upsertActivities(db, [activityRow('a1', now - 7_200_000, now - 3_600_000)]);
    db.run(sql`UPDATE garmin_activities SET workout_id = 'w'`);
    updateGarminState(db, { connectedAt: now, keyEndsOn: addDays(todayIsoDate(), 300) });

    await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() => expect(screen.getByText('Ligado ao Garmin')).toBeOnTheScreen());
    expect(screen.getByText('1 nos últimos 7 dias')).toBeOnTheScreen();
    expect(screen.getByText('ainda não buscou')).toBeOnTheScreen();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('confirms on "Atualizar" when the sync worked', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    updateGarminState(db, { connectedAt: Date.now(), keyEndsOn: addDays(todayIsoDate(), 300) });
    mockFetch.mockImplementation(async (url: string) =>
      url.endsWith('/token') ? answer(200, 'a.b.c') : answer(200, '[]'),
    );
    await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() => expect(screen.getByText('Ligado ao Garmin')).toBeOnTheScreen());

    await fireEvent.press(screen.getByText('Atualizar'));

    await waitFor(() =>
      expect(screen.getByText('Dados do relógio atualizados.')).toBeOnTheScreen(),
    );
  });

  it('warns in the last week of the key, and not before', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    updateGarminState(db, { connectedAt: 1, keyEndsOn: addDays(todayIsoDate(), 8) });
    const first = await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() => expect(screen.getByText('Ligado ao Garmin')).toBeOnTheScreen());
    await first.unmount();

    updateGarminState(db, { keyEndsOn: addDays(todayIsoDate(), 7) });
    await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() => expect(screen.getByText('A chave vence em 7 dias')).toBeOnTheScreen());
    expect(screen.getByText('Crie outra no Garmin Connect e troque aqui.')).toBeOnTheScreen();
  });

  it('says the key ended once its date is past', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    const ended = addDays(todayIsoDate(), -2);
    const [year, month, day] = ended.split('-');
    updateGarminState(db, { connectedAt: 1, keyEndsOn: ended });
    await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() =>
      expect(screen.getByText(`A chave venceu em ${day}/${month}`)).toBeOnTheScreen(),
    );
    expect(screen.getByText(`a atual venceu em ${day}/${month}/${year}`)).toBeOnTheScreen();
    expect(screen.queryByText('A chave vence hoje')).toBeNull();
  });

  it('shows the notice of a refused key with "Trocar a chave" and no "Atualizar"', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    updateGarminState(db, { connectedAt: 1, lastReason: 'refused' });
    await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() => expect(screen.getByText('A Garmin não aceitou a chave')).toBeOnTheScreen());
    expect(
      screen.getByText('Ela venceu ou foi apagada. Os dados já trazidos continuam aqui.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Atualizar')).toBeNull();
    await fireEvent.press(screen.getByText('Trocar a chave'));
    expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen();
  });

  it('opens on the change of key when the Saúde notice sent it, and back returns', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    updateGarminState(db, { connectedAt: 1, lastReason: 'refused' });
    mockParams = { trocar: '1' };
    await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    await fireEvent.press(screen.getByLabelText('Voltar'));
    await waitFor(() => expect(screen.getByText('A Garmin não aceitou a chave')).toBeOnTheScreen());
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('asks before disconnecting, then deletes the key and the state and keeps the rows', async () => {
    await saveKey(KEY);
    const db = createTestDb();
    updateGarminState(db, { connectedAt: 1, keyEndsOn: '2099-01-01' });
    upsertActivities(db, [activityRow('a1', 1000, 2000)]);
    await renderWithProviders(<GarminScreen />, { db });
    await waitFor(() => expect(screen.getByText('Ligado ao Garmin')).toBeOnTheScreen());

    await fireEvent.press(screen.getByText('Desligar do Garmin'));
    expect(
      screen.getByText(
        'As telas do relógio somem do app. Os dados já trazidos ficam guardados e voltam quando você ligar de novo.',
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Desligar'));

    await waitFor(() => expect(screen.getByText('2 · Cole a chave aqui')).toBeOnTheScreen());
    expect(await readKey()).toBeNull();
    expect(getGarminState(db).connectedAt).toBeNull();
    expect(db.get<{ n: number }>(sql`SELECT count(*) AS n FROM garmin_activities`)?.n).toBe(1);
  });
});
