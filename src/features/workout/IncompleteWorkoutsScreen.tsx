import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { listIncompleteWorkouts, type WorkoutListItem } from '@/db/repositories/workoutQueries';
import { formatTimeRange, parseIsoDate, weekdayName } from '@/domain/dates';
import { reportError } from '@/errors/reportError';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';

import { useReloadOnWorkoutsChanged } from './useWorkout';

/** "sexta, 27/11, 18:05 – 18:41"; "quarta, 25/11, horário não informado" when the times were never set. */
function dayText(item: WorkoutListItem): string {
  const [, month, day] = item.date.split('-');
  const weekday = weekdayName(parseIsoDate(item.date));
  if (!item.timesKnown) return `${weekday}, ${day}/${month}, horário não informado`;
  return `${weekday}, ${day}/${month}, ${formatTimeRange(item.startedAt, item.endedAt)}`;
}

/** The day line, with " · " and the place's name after it when the workout had a place. */
function whenText(item: WorkoutListItem): string {
  return item.placeName === null ? dayText(item) : `${dayText(item)} · ${item.placeName}`;
}

export default function IncompleteWorkoutsScreen() {
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  // `null` until the first read, so an empty list is never taken for one not read yet.
  const [items, setItems] = useState<WorkoutListItem[] | null>(null);

  const reload = useCallback(() => {
    try {
      setItems(listIncompleteWorkouts(db));
    } catch (error) {
      reportError(error, { screen: 'Treinos não concluídos', action: 'carregar treinos' });
    }
  }, [db]);

  // Whether this is the screen in front: the list stays mounted under the workout it opened, and
  // going back from there would close that workout's screens instead.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      reload();
      return () => setFocused(false);
    }, [reload]),
  );
  useReloadOnWorkoutsChanged(reload);

  const isEmpty = items !== null && items.length === 0;
  useEffect(() => {
    if (isEmpty && focused) router.back();
    // `router` may be a new object on every render; only the list being empty in front matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEmpty, focused]);

  return (
    <Screen>
      <TopBar title="Treinos não concluídos" onBack={() => router.back()} />
      <FlatList
        showsVerticalScrollIndicator={false}
        data={items ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <IncompleteRow item={item} onPress={() => router.push(`/workout/${item.id}`)} />
        )}
        contentContainerStyle={styles.listContent}
      />
    </Screen>
  );
}

/** One workout not concluded; held, a cut name is shown whole (mockup 223). */
function IncompleteRow({ item, onPress }: { item: WorkoutListItem; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({ kind: 'routine', parts: item.titleParts });
  return (
    <Pressable
      testID={`incomplete-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <RoutineTitle
          testID={`incomplete-title-${item.id}`}
          parts={item.titleParts}
          numberOfLines={1}
          textStyle={styles.title}
          onCutChange={whole.onCutChange}
        />
        <AppText
          variant="caption"
          color={colors.textMuted}
          // One line only with a place, whose name may be long; without one the line wraps as before.
          numberOfLines={item.placeName === null ? undefined : 1}
        >
          {whenText(item)}
        </AppText>
      </View>
      <Icon name="chevron-right" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    listContent: { paddingBottom: spacing.xl },
    row: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
      borderRadius: radius.sm,
    },
    pressed: { backgroundColor: colors.surface1 },
    text: { flex: 1 },
    title: { fontSize: 22, lineHeight: typography.title.lineHeight - 12 },
  });
