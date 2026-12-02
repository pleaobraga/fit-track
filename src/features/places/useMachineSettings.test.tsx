import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DbProvider } from '@/db/DbProvider';
import * as machineSettingsRepository from '@/db/repositories/machineSettings';
import { createPlace } from '@/db/repositories/places';
import type { Db } from '@/db/types';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { listErrors } from '@/errors/errorLog';
import { exerciseId, seededDb } from '@/testing/routineFixtures';
import { ToastProvider } from '@/ui/toast/ToastProvider';

import { useMachineSettings } from './useMachineSettings';

afterEach(() => jest.restoreAllMocks());

function wrapperFor(db: Db) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <GestureHandlerRootView>
        <DbProvider db={db}>
          <ToastProvider>
            <ErrorSinkRegistration />
            {children}
          </ToastProvider>
        </DbProvider>
      </GestureHandlerRootView>
    );
  };
}

type Props = { exercise: string | null; place: string | null };

async function renderSettings(db: Db, initialProps: Props) {
  return renderHook(({ exercise, place }: Props) => useMachineSettings(exercise, place, 'Teste'), {
    wrapper: wrapperFor(db),
    initialProps,
  });
}

const seat = { name: 'Altura do banco', value: '4' };
const back = { name: 'Encosto', value: '2' };
const higher = { name: 'Altura do banco', value: '7' };

describe('useMachineSettings', () => {
  it('reads the settings of the exercise at the place, and again when the place changes', async () => {
    const db = seededDb();
    const exercise = exerciseId(db, 'Voador');
    const smartFit = createPlace(db, 'Smart Fit Centro').id;
    const bluefit = createPlace(db, 'Bluefit Savassi').id;
    machineSettingsRepository.saveMachineSettings(db, {
      exerciseId: exercise,
      placeId: smartFit,
      settings: [seat, back],
    });
    machineSettingsRepository.saveMachineSettings(db, {
      exerciseId: exercise,
      placeId: bluefit,
      settings: [higher],
    });

    const { result, rerender } = await renderSettings(db, { exercise, place: smartFit });
    expect(result.current.shown).toEqual({
      settings: [seat, back],
      fromDefault: false,
      leftEmpty: false,
    });

    await rerender({ exercise, place: bluefit });
    expect(result.current.shown.settings).toEqual([higher]);

    await rerender({ exercise, place: null });
    // Without place: the default, which the first save at a place made.
    expect(result.current.shown).toEqual({
      settings: [seat, back],
      fromDefault: false,
      leftEmpty: false,
    });
  });

  it('shows nothing without an exercise', async () => {
    const { result } = await renderSettings(seededDb(), { exercise: null, place: null });

    expect(result.current.shown).toEqual({ settings: [], fromDefault: false, leftEmpty: false });
  });

  it('saves and reads again, giving true', async () => {
    const db = seededDb();
    const exercise = exerciseId(db, 'Voador');
    const smartFit = createPlace(db, 'Smart Fit Centro').id;
    const { result } = await renderSettings(db, { exercise, place: smartFit });

    let done = false;
    await act(async () => {
      done = result.current.save([seat, back]);
    });

    expect(done).toBe(true);
    // The first save at a place: its own list, so the default does not show.
    expect(result.current.shown).toEqual({
      settings: [seat, back],
      fromDefault: false,
      leftEmpty: false,
    });
    expect(listErrors(db)).toEqual([]);
  });

  it('reports a read that fails and shows nothing', async () => {
    const db = seededDb();
    const exercise = exerciseId(db, 'Voador');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(machineSettingsRepository, 'getMachineSettings').mockImplementation(() => {
      throw new Error('The stored machine settings are not valid JSON.');
    });

    const { result, rerender } = await renderSettings(db, { exercise, place: null });
    await rerender({ exercise, place: null });

    expect(result.current.shown).toEqual({ settings: [], fromDefault: false, leftEmpty: false });
    expect(listErrors(db)).toHaveLength(1);
    expect(listErrors(db)[0]).toMatchObject({
      screen: 'Teste',
      action: 'ler os ajustes do aparelho',
      message: 'The stored machine settings are not valid JSON.',
    });
  });

  it('reports a save that fails and gives false', async () => {
    const db = seededDb();
    const exercise = exerciseId(db, 'Voador');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(machineSettingsRepository, 'saveMachineSettings').mockImplementation(() => {
      throw new Error('disk full');
    });
    const { result } = await renderSettings(db, { exercise, place: null });

    let done = true;
    await act(async () => {
      done = result.current.save([seat]);
    });

    expect(done).toBe(false);
    expect(listErrors(db)[0]).toMatchObject({
      screen: 'Teste',
      action: 'gravar os ajustes do aparelho',
      message: 'disk full',
    });
    expect(result.current.shown.settings).toEqual([]);
  });
});
