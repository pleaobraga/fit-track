import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { unarchiveRoutine, type RoutineListItem } from '@/db/repositories/routines';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { CutText } from '@/ui/CutText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { ArchivedFoot } from '@/ui/ArchivedFoot';
import { Icon } from '@/ui/Icon';
import { InfoNote } from '@/ui/InfoNote';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { describeArchivedOn, describeReactivation, describeRoutineWorkouts } from './archivedText';
import { RoutineGroups } from './RoutineGroups';
import { notifyRoutinesChanged, useRoutines } from './useRoutines';

/**
 * The archived routines (mockup 171): each one in the card of the Fichas list with its whole name,
 * a recessed foot with the archive day and "Reativar", and the note in a recessed box.
 */
export default function ArchivedRoutinesScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt('Fichas arquivadas');
  const { items } = useRoutines({ archived: true });

  const restore = (item: RoutineListItem) => {
    if (!attempt('reativar ficha', () => unarchiveRoutine(db, item.id))) return;
    notifyRoutinesChanged();
    toast.show({ message: describeReactivation(item.name) });
  };

  const open = (item: RoutineListItem) => router.push(`/routines/view/${item.id}`);

  return (
    <Screen>
      <TopBar title="Fichas arquivadas" onBack={() => router.back()} />
      <FlatList
        showsVerticalScrollIndicator={false}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View testID={`archived-row-${item.id}`} style={styles.card}>
            <ArchivedRoutineBody item={item} onPress={() => open(item)} />
            <ArchivedFoot
              label={describeArchivedOn(item.archivedAt ?? 0)}
              onRestore={() => restore(item)}
            />
          </View>
        )}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <AppText variant="body" color={colors.textMuted} style={styles.empty}>
            Nenhuma ficha arquivada
          </AppText>
        }
        ListFooterComponent={
          items.length > 0 ? (
            <View style={styles.note}>
              <InfoNote testID="archived-note">
                Fichas arquivadas não entram no calendário. Os treinos feitos com elas continuam no
                histórico e nas análises.
              </InfoNote>
            </View>
          ) : undefined
        }
      />
    </Screen>
  );
}

/** The part of an archived routine that opens it; held, a cut name is shown whole (mockup 223). */
function ArchivedRoutineBody({ item, onPress }: { item: RoutineListItem; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({ kind: 'routine', parts: { name: item.name, variation: null } });
  return (
    <Pressable
      testID={`archived-open-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.body, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <View style={styles.tile}>
          <Icon name="routines" size={18} color={colors.accent} />
        </View>
        <CutText
          testID={`archived-name-${item.id}`}
          variant="title"
          numberOfLines={2}
          style={styles.name}
          boxStyle={styles.nameBox}
          onCutChange={whole.onCutChange}
        >
          {item.name}
        </CutText>
      </View>
      <RoutineGroups groups={item.groups} />
      <AppText variant="caption" color={colors.textMuted} style={styles.workouts}>
        {describeRoutineWorkouts(item.workoutCount)}
      </AppText>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    listContent: { paddingBottom: spacing.xl },
    // The card of the Fichas list (RoutineCard, mockup 86).
    card: {
      marginTop: 10,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    body: { padding: spacing.md, paddingBottom: 12 },
    pressed: { backgroundColor: colors.surface2 },
    top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    tile: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // The name and its hidden copy (mockup 223) take the room beside the tile.
    nameBox: { flex: 1 },
    name: { flex: 1, fontSize: 24, lineHeight: typography.title.lineHeight - 10 },
    workouts: { marginTop: 4 },
    note: { marginTop: spacing.md },
    empty: { paddingVertical: spacing.xxl, textAlign: 'center' },
  });
