import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { getRoutineDraft, unarchiveRoutine } from '@/db/repositories/routines';
import type { Db } from '@/db/types';
import { formatSeconds } from '@/domain/duration';
import { describeRecurrence, draftVariationLabels } from '@/domain/routines/recurrence';
import type { RoutineDraft, RoutineExerciseDraft } from '@/domain/routines/types';
import { describeSets } from '@/domain/routines/validate';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';
import { useToast } from '@/ui/toast/useToast';

import { MiniPlates } from '../workout/MiniPlates';
import { describeReactivation } from './archivedText';
import { OutlinedAction } from './OutlinedAction';
import { notifyRoutinesChanged } from './useRoutines';

const SCREEN = 'Ficha arquivada';

type Loaded = { ok: true; draft: RoutineDraft } | { ok: false; error: unknown };

function load(db: Db, id: string | undefined): Loaded {
  try {
    const found = id === undefined ? null : getRoutineDraft(db, id);
    if (!found) return { ok: false, error: new Error(`Routine not found: ${id}`) };
    return { ok: true, draft: found.draft };
  } catch (error) {
    return { ok: false, error };
  }
}

function Fact({ icon, testID, text }: { icon: IconName; testID?: string; text: string }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={17} color={colors.textMuted} testID={testID} />
      <AppText variant="body" color={colors.textSecondary}>
        {text}
      </AppText>
    </View>
  );
}

function ExerciseLine({ exercise }: { exercise: RoutineExerciseDraft }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID={`exercise-row-${exercise.exerciseId}`} style={styles.exercise}>
      <View style={styles.title}>
        <AppText variant="heading" style={styles.name}>
          {exercise.exerciseName}
        </AppText>
        <Tag label={exercise.groupName} />
      </View>
      <View style={styles.sets}>
        <MiniPlates kinds={exercise.sets.map((set) => set.kind)} />
        <AppText variant="caption" color={colors.textMuted}>
          {describeSets(exercise.sets)}
        </AppText>
      </View>
    </View>
  );
}

/**
 * `/routines/view/<id>`: an archived routine as it was left, for reading only. "Reativar" is the
 * one action: it brings the routine back to the list and closes the screen.
 */
export default function ArchivedRoutineScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [loaded] = useState(() => load(db, id));
  const [selected, setSelected] = useState(0);
  // Set at the first press of "Reativar" and kept once it went through: the screen is on its way
  // out, and a second press would go back and show the toast again.
  const reactivating = useRef(false);

  useEffect(() => {
    if (loaded.ok) return;
    reportError(loaded.error, { screen: SCREEN, action: 'abrir ficha arquivada' });
    router.back();
  }, [loaded, router]);

  if (!loaded.ok || id === undefined) return null;
  const { draft } = loaded;
  const total = draft.variations.length;

  const reactivate = () => {
    if (reactivating.current) return;
    reactivating.current = true;
    if (!attempt('reativar ficha', () => unarchiveRoutine(db, id))) {
      reactivating.current = false;
      return;
    }
    // Outside the `attempt`: the routine is reactivated now, so the guard stays up whatever follows.
    notifyRoutinesChanged();
    router.back();
    toast.show({ message: describeReactivation(draft.name) });
  };

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="back" onPress={() => router.back()} accessibilityLabel="Voltar" />
        <View style={styles.barTitle}>
          <AppText variant="heading" numberOfLines={1} style={styles.barName}>
            {draft.name}
          </AppText>
          <Tag label="arquivada" />
        </View>
        <OutlinedAction label="Reativar" icon="upload" color={colors.accent} onPress={reactivate} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Fact
          icon={draft.recurrence.type === 'rest_days' ? 'repeat' : 'calendar'}
          testID={`recurrence-icon-${draft.recurrence.type}`}
          text={describeRecurrence(draft.recurrence)}
        />
        <Fact
          icon="clock"
          text={
            draft.restSeconds === null
              ? 'descanso não definido'
              : `descanso de ${formatSeconds(draft.restSeconds)}`
          }
        />
        {total > 1 ? (
          <View style={styles.tabs}>
            {draftVariationLabels(draft).map((label, index) => {
              const on = index === selected;
              return (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setSelected(index)}
                  style={[styles.tab, on && styles.tabSelected]}
                >
                  <AppText
                    variant="body"
                    color={on ? colors.text : colors.textSecondary}
                    style={on && styles.tabTextSelected}
                  >
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {(draft.variations[selected]?.exercises ?? []).map((exercise) => (
          <ExerciseLine key={exercise.exerciseId} exercise={exercise} />
        ))}
      </ScrollView>
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
      minHeight: 44,
    },
    barTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    barName: { flexShrink: 1 },
    content: { gap: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xl },
    fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
    tab: {
      minWidth: 44,
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabSelected: { backgroundColor: colors.surface3 },
    tabTextSelected: { fontFamily: fontFamilies.semiBold },
    exercise: {
      gap: 6,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
    name: { fontSize: 17 },
    sets: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  });
