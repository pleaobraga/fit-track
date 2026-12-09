import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { getMuscleGroupName, listGroupWorkSets } from '@/db/repositories/analysisQueries';
import type { Db } from '@/db/types';
import { workDiff, type Diff } from '@/domain/analysis/comparison';
import type { SliceWorkout } from '@/domain/analysis/slices';
import { roundedKilograms, formatWork, setsWork } from '@/domain/analysis/work';
import { formatIsoDayMonth } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { CutText } from '@/ui/CutText';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';

import { DiffValue } from './DiffValue';
import { StackedControls } from './StackedEvolutionView';
import { useStackedEvolution, type StackedRead } from './useStackedEvolution';

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

function readGroup(db: Db, id: string): StackedRead<string> {
  const name = getMuscleGroupName(db, id);
  if (name === null) return { subject: null, sessions: [] };
  return { subject: name, sessions: listGroupWorkSets(db, id) };
}

/** "na Ficha B", "na Ficha A e na Ficha B", "em 3 fichas": the routines of the workouts shown. */
export function routinesText(sessions: readonly SliceWorkout[]): string {
  const names = new Map<string, string>();
  for (const session of sessions) names.set(session.routineId, session.routineName);
  const sorted = [...names.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (sorted.length > 2) return `em ${sorted.length} fichas`;
  return sorted.map((name) => `na ${name}`).join(' e ');
}

type ExerciseRow = {
  exerciseId: string;
  name: string;
  lastDate: string;
  /** Work in gram-reps of the last time. */
  lastWork: number;
  /** Against the time before, in the same filter; null when it was done once. */
  diff: Diff | null;
};

/**
 * Each exercise of the group done in the workouts shown, the newest first (on the same day, in the
 * order of the workout), with the work of its last time and the difference to the time before.
 */
export function exerciseRows(sessions: readonly SliceWorkout[]): ExerciseRow[] {
  const newestFirst = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const seen = new Map<string, { row: ExerciseRow; previous: number | null }>();
  const order: string[] = [];
  for (const session of newestFirst) {
    const works = new Map<string, { name: string; work: number }>();
    for (const set of session.sets) {
      const work = setsWork([set]);
      if (work <= 0) continue;
      const entry = works.get(set.exerciseId) ?? { name: set.exerciseName, work: 0 };
      entry.work += work;
      works.set(set.exerciseId, entry);
    }
    for (const [exerciseId, { name, work }] of works) {
      const found = seen.get(exerciseId);
      if (found === undefined) {
        order.push(exerciseId);
        seen.set(exerciseId, {
          row: { exerciseId, name, lastDate: session.date, lastWork: work, diff: null },
          previous: null,
        });
      } else if (found.previous === null) {
        found.previous = work;
      }
    }
  }
  return order.flatMap((exerciseId) => {
    const found = seen.get(exerciseId);
    if (found === undefined) return [];
    const { row, previous } = found;
    const diff =
      previous === null
        ? null
        : workDiff((roundedKilograms(row.lastWork) - roundedKilograms(previous)) * 1000);
    return [{ ...row, diff }];
  });
}

/**
 * The analysis of a muscle group (mockup 200, option 2): its name and the routines it was done in,
 * the period, the row of places, the work of each workout with it split by exercise, and its
 * exercises with their last time, each opening the evolution of the exercise. A group that no
 * longer exists goes back, once.
 */
export default function GroupAnalysisScreen() {
  const router = useRouter();
  const db = useDb();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ id?: string | string[]; place?: string | string[] }>();
  const id = firstParam(params.id);
  const read = useCallback(() => readGroup(db, id), [db, id]);
  const evolution = useStackedEvolution(read, {
    by: 'exercise',
    initialPlace: firstParam(params.place) || null,
    initialWorkoutId: null,
    errorScreen: 'Análise do grupo',
  });
  const { subject, failed, sessions } = evolution;

  const missing = subject === null && !failed;
  const left = useRef(false);
  useEffect(() => {
    if (!missing || left.current) return;
    left.current = true;
    router.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  const rows = useMemo(() => exerciseRows(sessions), [sessions]);

  if (failed) {
    return (
      <Screen>
        <TopBar title="Evolução" onBack={() => router.back()} />
      </Screen>
    );
  }
  if (subject === null) return null;

  const routines = routinesText(sessions);

  return (
    <Screen>
      <TopBar title="Evolução" onBack={() => router.back()} />
      <ScrollView
        style={staticStyles.scroll}
        contentContainerStyle={staticStyles.content}
        showsVerticalScrollIndicator={false}
      >
        <TapText
          testID="group-analysis-name"
          fullText={{ kind: 'group', name: subject }}
          variant="title"
          numberOfLines={2}
          style={styles.name}
        >
          {subject}
        </TapText>
        <AppText variant="caption" color={colors.textMuted} style={styles.subtitle}>
          {routines === '' ? 'Grupo muscular' : `Grupo muscular · ${routines}`}
        </AppText>
        <StackedControls evolution={evolution} title="Trabalho por treino" legendUnit={false} />
        {rows.length > 0 ? (
          <>
            <AppText variant="label" color={colors.textMuted} style={styles.section}>
              {`EXERCÍCIOS DE ${subject.toLocaleUpperCase('pt-BR')}`}
            </AppText>
            <View style={styles.card}>
              {rows.map((row, index) => (
                <GroupExerciseRow
                  key={row.exerciseId}
                  row={row}
                  group={subject}
                  divided={index > 0}
                  onPress={() => router.push(`/analysis/exercise/${row.exerciseId}`)}
                />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const staticStyles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingBottom: spacing.xl },
});

/** One exercise of the group; held, a cut name is shown whole (mockup 223). */
function GroupExerciseRow({
  row,
  group,
  divided,
  onPress,
}: {
  row: ExerciseRow;
  group: string;
  divided: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({ kind: 'exercise', name: row.name, group });
  const last = `último em ${formatIsoDayMonth(row.lastDate)} · ${formatWork(row.lastWork)}`;
  return (
    <Pressable
      testID={`group-exercise-${row.exerciseId}`}
      accessibilityRole="button"
      accessibilityLabel={[
        row.name,
        last,
        row.diff === null ? 'primeira vez' : row.diff.spoken,
      ].join(', ')}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.row, divided && styles.divided, pressed && styles.pressed]}
    >
      <View style={styles.rowText}>
        <CutText
          testID={`group-name-${row.exerciseId}`}
          variant="body"
          numberOfLines={2}
          style={styles.exercise}
          onCutChange={whole.onCutChange}
        >
          {row.name}
        </CutText>
        <AppText variant="caption" color={colors.textMuted}>
          {last}
        </AppText>
      </View>
      {row.diff === null ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.first}>
          primeira vez
        </AppText>
      ) : (
        <DiffValue diff={row.diff} />
      )}
      <Icon name="chevron-right" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    name: { marginTop: spacing.md, lineHeight: 36 },
    subtitle: { marginTop: 2 },
    section: { marginTop: spacing.lg, marginBottom: spacing.sm, letterSpacing: 0.6 },
    card: {
      paddingHorizontal: 13,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    row: {
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 10,
    },
    divided: { borderTopWidth: 1, borderTopColor: colors.line1 },
    pressed: { opacity: 0.6 },
    rowText: { flex: 1, minWidth: 0, gap: 2 },
    exercise: { fontFamily: fontFamilies.medium, fontSize: 15, lineHeight: 21 },
    first: { fontFamily: fontFamilies.medium },
  });
