import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import {
  getRoutineDraft,
  getRoutineVersion,
  listRoutineVersions,
  type RoutineVersionItem,
} from '@/db/repositories/routines';
import type { Db } from '@/db/types';
import type { RoutineDraft } from '@/domain/routines/types';
import { reportError } from '@/errors/reportError';
import { spacing } from '@/theme/tokens';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { InfoNote } from '@/ui/InfoNote';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';

import { VersionCard } from './VersionCard';

const HISTORY_SCREEN = 'Histórico da ficha';

type History = { name: string; versions: RoutineVersionItem[]; failure: unknown };

/** The saved versions of a routine; a failed read comes back as `failure`, with no versions. */
function loadHistory(db: Db, id: string): History {
  try {
    return {
      name: getRoutineDraft(db, id)?.draft.name ?? '',
      versions: listRoutineVersions(db, id),
      failure: null,
    };
  } catch (failure) {
    return { name: '', versions: [], failure };
  }
}

/**
 * The versions a routine has been saved as, newest first. Tapping one opens the routine as it was
 * then, to read only. Only saved versions appear here, never the unsaved draft.
 */
export default function RoutineHistoryScreen() {
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';

  const [history] = useState(() => loadHistory(db, id));
  const [opened, setOpened] = useState<{ version: number; routine: RoutineDraft } | null>(null);

  const empty = history.versions.length === 0;
  const left = useRef(false);
  useEffect(() => {
    if (!empty || left.current) return;
    left.current = true;
    if (history.failure !== null) {
      reportError(history.failure, { screen: HISTORY_SCREEN, action: 'abrir histórico' });
    }
    router.back();
  }, [empty, history.failure, router]);

  if (empty) return null;

  const toggle = (version: number) => {
    if (opened?.version === version) {
      setOpened(null);
      return;
    }
    try {
      const routine = getRoutineVersion(db, id, version);
      if (routine === null) throw new Error(`Routine version not found: ${id} v${version}`);
      setOpened({ version, routine });
    } catch (error) {
      reportError(error, { screen: HISTORY_SCREEN, action: 'abrir versão' });
    }
  };

  return (
    <Screen>
      {/* "Histórico" in the bar and the routine name on the line below, in up to two lines
          (mockup 219). */}
      <TopBar title="Histórico" onBack={() => router.back()} />
      <TapText
        testID="history-routine-name"
        fullText={{ kind: 'routine', parts: { name: history.name, variation: null } }}
        variant="heading"
        numberOfLines={2}
        style={styles.routineName}
      >
        {history.name}
      </TapText>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {history.versions.map((item) => (
          <VersionCard
            key={item.version}
            item={item}
            opened={opened?.version === item.version ? opened.routine : null}
            onPress={() => toggle(item.version)}
          />
        ))}
        <View style={styles.note}>
          <InfoNote testID="history-note">
            Os treinos antigos continuam mostrando a ficha como ela era no dia em que foram feitos.
          </InfoNote>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  routineName: { marginBottom: spacing.sm },
  fill: { flex: 1 },
  content: { paddingBottom: spacing.xl },
  note: { marginTop: spacing.sm },
});
