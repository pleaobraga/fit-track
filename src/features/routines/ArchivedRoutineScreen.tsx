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
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';
import { slopTo48 } from '@/ui/touch';

import { MiniPlates } from '../workout/MiniPlates';
import { describeReactivation } from './archivedText';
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

function Fact({
  icon,
  iconColor,
  testID,
  text,
}: {
  icon: IconName;
  iconColor: string;
  testID?: string;
  text: string;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={17} color={iconColor} testID={testID} />
      <AppText variant="body" color={colors.textSecondary} style={styles.factText}>
        {text}
      </AppText>
    </View>
  );
}

/** One exercise in the card of the routine editor (mockup 88): name, group, dumbbells, count. */
function ExerciseCard({ exercise }: { exercise: RoutineExerciseDraft }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID={`exercise-row-${exercise.exerciseId}`} style={styles.exercise}>
      <View style={styles.title}>
        <AppText variant="heading" style={styles.name}>
          {exercise.exerciseName}
        </AppText>
        <Tag label={exercise.groupName} raised />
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
 * `/routines/view/<id>`: an archived routine as it was left, for reading only (mockup 171): the bar
 * of the other screens with a bordered "Reativar", the whole name below with its "arquivada" tag,
 * the rules in a block and the exercises in cards. "Reativar" is the one action: it brings the
 * routine back to the list and closes the screen.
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

  const labels = draftVariationLabels(draft);
  const listTitle =
    total > 1
      ? `EXERCÍCIOS DA VARIAÇÃO ${(labels[selected] ?? '').toUpperCase()}`
      : 'EXERCÍCIOS DA FICHA';

  return (
    <Screen>
      <TopBar
        title="Ficha arquivada"
        onBack={() => router.back()}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reativar"
            onPress={reactivate}
            hitSlop={slopTo48(44)}
            style={({ pressed }) => [styles.reactivate, pressed && styles.reactivatePressed]}
          >
            <Icon name="upload" size={16} color={colors.accent} />
            <AppText variant="label" color={colors.accent} style={styles.reactivateText}>
              Reativar
            </AppText>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <AppText variant="title">{draft.name}</AppText>
          <View style={styles.tag}>
            <Tag label="arquivada" />
          </View>
        </View>
        <View testID="archived-rules" style={styles.rules}>
          <Fact
            icon={draft.recurrence.type === 'rest_days' ? 'repeat' : 'calendar'}
            iconColor={draft.recurrence.type === 'rest_days' ? colors.accent : colors.warmup}
            testID={`recurrence-icon-${draft.recurrence.type}`}
            text={describeRecurrence(draft.recurrence)}
          />
          <View style={styles.rulesDivider} />
          <Fact
            icon="clock"
            iconColor={colors.accent}
            text={
              draft.restSeconds === null
                ? 'descanso não definido'
                : `descanso de ${formatSeconds(draft.restSeconds)}`
            }
          />
        </View>
        {total > 1 ? (
          <View style={styles.tabs}>
            {labels.map((label, index) => {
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
        <AppText variant="label" color={colors.textMuted} style={styles.listLabel}>
          {listTitle}
        </AppText>
        {(draft.variations[selected]?.exercises ?? []).map((exercise) => (
          <ExerciseCard key={exercise.exerciseId} exercise={exercise} />
        ))}
      </ScrollView>
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // The bordered header button of the other screens (IconButton, mockup 159), with a label.
    reactivate: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line2,
      backgroundColor: colors.surface1,
    },
    reactivatePressed: { backgroundColor: colors.surface2 },
    reactivateText: { fontFamily: fontFamilies.semiBold },
    content: { gap: 10, paddingTop: spacing.sm, paddingBottom: spacing.xl },
    head: { gap: 6, marginBottom: 2 },
    tag: { flexDirection: 'row' },
    rules: {
      paddingHorizontal: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    rulesDivider: { height: 1, backgroundColor: colors.line1 },
    fact: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
    factText: { flex: 1 },
    tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.xs },
    // 48 dp like the variation tabs of the editor (validation point F).
    tab: {
      minWidth: 48,
      minHeight: 48,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabSelected: { backgroundColor: colors.surface3 },
    tabTextSelected: { fontFamily: fontFamilies.semiBold },
    listLabel: {
      marginTop: spacing.sm,
      paddingLeft: spacing.xs,
      fontSize: 12,
      lineHeight: 17,
      letterSpacing: 0.6,
    },
    exercise: {
      gap: 6,
      padding: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
    name: { fontSize: 16 },
    sets: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  });
