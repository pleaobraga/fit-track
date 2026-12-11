import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { workoutsWithWatchSince } from '@/db/repositories/garminQueries';
import { clearGarminState, updateGarminState } from '@/db/repositories/garminState';
import { todayIsoDate } from '@/domain/dates';
import { keyEndDate, keyNotice, updatedText, workoutsWithWatchText } from '@/domain/garmin/text';
import type { KeyValidity } from '@/domain/garmin/types';
import { deleteKey, saveKey } from '@/garmin/keyStore';
import { cancelSync } from '@/garmin/sync';
import { appGarminClient, setGarminConnected, useGarminState } from '@/garmin/useGarminState';
import { useSyncFeedback } from '@/garmin/useSyncFeedback';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';
import { useNow } from '@/features/workout/useNow';

import { GarminConnect, type ConnectOutcome } from './GarminConnect';
import { GarminConnected } from './GarminConnected';

const WEEK_MS = 7 * 24 * 3_600_000;

/** Configurações › Garmin: connect, or see the connection (mockups 257, 268 Tela 6 and 270). */
export default function GarminScreen() {
  const db = useDb();
  const router = useRouter();
  const tellSync = useSyncFeedback();
  const garmin = useGarminState();
  // The Saúde notice opens this screen straight on the change of key (mockup 271).
  const params = useLocalSearchParams<{ trocar?: string }>();
  const [changingKey, setChangingKey] = useState(params.trocar === '1');
  const [confirmingOff, setConfirmingOff] = useState(false);
  const now = useNow(60_000);

  // While a new key is being pasted, back returns to the connected screen.
  useFocusEffect(
    useCallback(() => {
      if (!changingKey) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setChangingKey(false);
        return true;
      });
      return () => subscription.remove();
    }, [changingKey]),
  );

  const connect = async (key: string, validity: KeyValidity): Promise<ConnectOutcome> => {
    // Checked with the app's client; the access it gives runs the first sync (one token request).
    const result = await appGarminClient().openSession(key);
    if (!result.ok) {
      if (result.reason === 'refused' || result.reason === 'offline') return result.reason;
      return 'other';
    }
    if (!(await saveKey(key))) return 'refused';
    const at = Date.now();
    updateGarminState(db, {
      connectedAt: at,
      validityDays: validity,
      keyEndsOn: keyEndDate(todayIsoDate(new Date(at)), validity),
      lastReason: null,
    });
    setChangingKey(false);
    setGarminConnected(true);
    // A sync of the old key, if one runs, gives way to one with the new key.
    cancelSync();
    // The first sync tells only an error (the screen already shows it searching).
    void garmin.syncNow({ session: result.value }).then((reason) => {
      if (reason !== 'ok') tellSync(reason, { since: null, refusedToo: false });
    });
    return 'ok';
  };

  const update = async () => {
    const reason = await garmin.syncNow();
    const since = garmin.lastOkAt === null ? null : updatedText(garmin.lastOkAt, Date.now());
    // A refused key turns this screen into its notice; no toast is needed for it.
    tellSync(reason, { since, refusedToo: false });
  };

  const disconnect = async () => {
    setConfirmingOff(false);
    cancelSync();
    await deleteKey();
    clearGarminState(db);
    setGarminConnected(false);
  };

  const showConnect = garmin.connected === false || changingKey;

  return (
    <Screen>
      <TopBar title="Garmin" onBack={() => (changingKey ? setChangingKey(false) : router.back())} />
      {garmin.connected === null ? null : showConnect ? (
        <GarminConnect onConnect={connect} />
      ) : (
        <GarminConnected
          refused={garmin.lastReason === 'refused'}
          notice={keyNotice(garmin.keyEndsOn, todayIsoDate(new Date(now)))}
          keyEndsOn={garmin.keyEndsOn}
          updated={garmin.lastOkAt === null ? null : updatedText(garmin.lastOkAt, now)}
          workoutsWithWatch={workoutsWithWatchText(workoutsWithWatchSince(db, now - WEEK_MS))}
          running={garmin.running}
          onUpdate={() => void update()}
          onChangeKey={() => setChangingKey(true)}
          onDisconnect={() => setConfirmingOff(true)}
        />
      )}
      <ConfirmDialog
        visible={confirmingOff}
        title="Desligar do Garmin?"
        message="As telas do relógio somem do app. Os dados já trazidos ficam guardados e voltam quando você ligar de novo."
        confirmLabel="Desligar"
        cancelLabel="Cancelar"
        danger
        onConfirm={() => void disconnect()}
        onCancel={() => setConfirmingOff(false)}
      />
    </Screen>
  );
}
