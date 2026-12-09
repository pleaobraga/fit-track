import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import {
  registerAbsence,
  undoAbsence,
  type AbsenceEntry,
  type CalendarDay,
  type PlannedEntry,
  type WorkoutEntry,
} from '@/db/repositories/planning';
import { getRoutineDraft } from '@/db/repositories/routines';
import { listStartOptions } from '@/db/repositories/workoutQueries';
import { getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { formatTimeRange } from '@/domain/dates';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { NOTHING_DONE_TEXT, splitDone } from '@/domain/workouts/doneOnly';
import { formatEstimate, formatMinutes } from '@/domain/workouts/estimate';
import type { Workout } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { TapExerciseName, TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { useToast } from '@/ui/toast/useToast';
import { slopTo48 } from '@/ui/touch';
import { RoutineTitle } from '@/ui/RoutineTitle';

import { PlaceLine } from '../places/PlaceLine';
import { AbsenceCard } from '../today/AbsenceCard';
import { PlannedCard } from '../today/PlannedCard';
import { openWorkoutExercise } from '../today/useToday';
import { RoutineGroups } from '../routines/RoutineGroups';
import { MiniPlates } from '../workout/MiniPlates';
import { NotDoneCard } from '../workout/NotDoneCard';
import { ACTION_CHANGE_GUARD_MS, footClock } from '../workout/useFootGuard';
import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { WorkoutExerciseBlock } from '../workout/WorkoutExerciseBlock';
import { SetsLine, techniqueMarks } from '@/features/workout/SetsLine';
import { GroupFrame } from '@/features/groups/GroupFrame';
import { groupsOf } from '@/domain/routines/groups';

const SCREEN = 'Calendário';
const SECOND_MS = 1000;

type Props = { day: CalendarDay; today: string };

/** What the entries of the day need besides themselves, read while rendering. */
type DayData = {
  workouts: Map<string, Workout>;
  /** The exercises of the planned workout of a future day. */
  plannedExercises: RoutineExerciseDraft[];
  /** The active routines in list order, for a past day to launch a workout on; empty for a day with a workout. */
  activeRoutineIds: string[];
  error: unknown;
};

function readDayData(db: Db, day: CalendarDay, today: string): DayData {
  const data: DayData = {
    workouts: new Map(),
    plannedExercises: [],
    activeRoutineIds: [],
    error: null,
  };
  try {
    const launchable = day.date < today && !day.entries.some((entry) => entry.kind === 'workout');
    if (launchable) data.activeRoutineIds = listStartOptions(db).map((option) => option.routineId);
    for (const entry of day.entries) {
      if (entry.kind === 'workout') {
        const workout = getWorkout(db, entry.workoutId);
        if (workout) data.workouts.set(entry.workoutId, workout);
      } else if (entry.kind === 'planned' && day.date !== today) {
        const stored = getRoutineDraft(db, entry.routineId);
        data.plannedExercises = stored?.draft.variations[entry.variationIndex]?.exercises ?? [];
      }
    }
  } catch (error) {
    data.error = error;
  }
  return data;
}

function DoneExercises({
  workout,
  onOpen,
}: {
  workout: Workout;
  onOpen: (position: number) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { done, notDone } = splitDone(workout.exercises);
  return (
    <>
      {done.length === 0 ? (
        <AppText variant="label" color={colors.textMuted} style={styles.nothingDone}>
          {NOTHING_DONE_TEXT}
        </AppText>
      ) : (
        <View style={styles.exercises}>
          {done.map(({ exercise, position }) => (
            <WorkoutExerciseBlock
              key={exercise.id}
              exercise={exercise}
              highlighted={false}
              undoableSkip={false}
              onPress={() => onOpen(position)}
            />
          ))}
        </View>
      )}
      <NotDoneCard items={notDone} onOpen={onOpen} />
    </>
  );
}

/** Mirrors Tela 6 (mockup 83) + expandable blocks (mockup 82), per mockup 103. */
function WorkoutBlock({ entry, workout }: { entry: WorkoutEntry; workout: Workout | undefined }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const inProgress = entry.status === 'in_progress';
  const completed = entry.status === 'completed';
  // Held, a cut title is shown whole (mockup 223); a tap opens the workout.
  const whole = useCutFullText({ kind: 'routine', parts: entry.titleParts });
  return (
    <View testID={`day-workout-${entry.workoutId}`} style={styles.block}>
      <View style={styles.card}>
        <View style={styles.cardBody}>
          <View style={styles.titleRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={entry.title}
              onPress={() => router.push(`/workout/${entry.workoutId}`)}
              onLongPress={whole.open}
              hitSlop={{ top: slopTo48(44), bottom: slopTo48(44) }}
              style={({ pressed }) => [styles.titleTap, pressed && styles.pressed]}
            >
              <RoutineTitle
                testID={`day-workout-title-${entry.workoutId}`}
                parts={entry.titleParts}
                numberOfLines={2}
                onCutChange={whole.onCutChange}
              />
            </Pressable>
            {inProgress ? null : completed ? (
              <View style={[styles.badge, { backgroundColor: colors.upSurface }]}>
                <Icon name="check" size={12} color={colors.up} />
                <AppText variant="caption" color={colors.up} style={styles.badgeText}>
                  Feito
                </AppText>
              </View>
            ) : (
              <View style={[styles.badge, { backgroundColor: colors.accentTile }]}>
                <Icon name="alert" size={12} color={colors.accent} />
                <AppText variant="caption" color={colors.accent} style={styles.badgeText}>
                  Não concluído
                </AppText>
              </View>
            )}
          </View>

          {entry.placeName === null ? null : (
            <View style={styles.wellRow}>
              <PlaceLine name={entry.placeName} />
            </View>
          )}

          {inProgress ? (
            workout ? (
              <View style={styles.action}>
                <Button
                  label="Continuar treino"
                  icon="play"
                  variant="primary"
                  onPress={() => openWorkoutExercise(router, workout)}
                />
              </View>
            ) : null
          ) : entry.timesKnown ? (
            <View style={styles.stats}>
              <View style={styles.statBox}>
                <AppText variant="caption" color={colors.textMuted}>
                  Duração
                </AppText>
                <View style={styles.statValueRow}>
                  <View style={[styles.statTile, { backgroundColor: colors.accentTile }]}>
                    <Icon name="clock" size={14} color={colors.accent} />
                  </View>
                  <AppText variant="number" style={styles.statValue}>
                    {formatMinutes(entry.durationMs / SECOND_MS)}
                  </AppText>
                </View>
              </View>
              <View style={[styles.statBox, styles.statBoxWide]}>
                <AppText variant="caption" color={colors.textMuted}>
                  Horário
                </AppText>
                <View style={styles.statValueRow}>
                  <View style={[styles.statTile, { backgroundColor: colors.warmupTile }]}>
                    <Icon name="play" size={13} color={colors.warmup} />
                  </View>
                  <AppText variant="number" color={colors.textSecondary} style={styles.statRange}>
                    {formatTimeRange(entry.startedAt, entry.endedAt)}
                  </AppText>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.wellRow}>
              <Icon name="clock" size={14} color={colors.warmup} />
              <AppText variant="label" color={colors.textSecondary} style={styles.wellText}>
                horário não informado
              </AppText>
            </View>
          )}
        </View>

        {inProgress ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver análise deste treino"
            onPress={() => router.push(`/analysis/workout/${entry.workoutId}`)}
            style={({ pressed }) => [styles.cardFooter, pressed && styles.cardFooterPressed]}
          >
            <View style={styles.footerLeft}>
              <Icon name="chart" size={15} color={colors.accent} />
              <AppText variant="label" color={colors.accent} style={styles.footerText}>
                Ver análise deste treino
              </AppText>
            </View>
            <Icon name="chevron-right" size={16} color={colors.accent} />
          </Pressable>
        )}
      </View>

      {!inProgress && workout ? (
        <DoneExercises
          workout={workout}
          onOpen={(position) => router.push(`/workout/${entry.workoutId}/exercise/${position}`)}
        />
      ) : null}
    </View>
  );
}

/** Planned future day (mockup 103): summary card inheriting 76/77 + exercise cards with 77 dumbbells. */
function PlannedBlock({
  entry,
  exercises,
}: {
  entry: PlannedEntry;
  exercises: RoutineExerciseDraft[];
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="day-planned" style={styles.block}>
      <View style={styles.card}>
        <View style={styles.cardBody}>
          <View style={styles.titleRow}>
            <TapRoutineTitle
              testID="day-planned-title"
              parts={entry.titleParts}
              numberOfLines={2}
              boxStyle={styles.titleText}
            />
            <View style={styles.plannedPill}>
              <Icon name="calendar" size={12} color={colors.textSecondary} />
              <AppText variant="caption" color={colors.textSecondary}>
                planejado
              </AppText>
            </View>
          </View>
          <View style={styles.stats}>
            <View style={styles.statBox}>
              <AppText variant="caption" color={colors.textMuted}>
                Exercícios
              </AppText>
              <View style={styles.statValueRow}>
                <Icon name="dumbbell" size={15} color={colors.accent} />
                <AppText variant="number" style={styles.statValue}>
                  {String(exercises.length || entry.exerciseCount)}
                </AppText>
              </View>
            </View>
            <View style={styles.statBox}>
              <AppText variant="caption" color={colors.textMuted}>
                Estimativa
              </AppText>
              <View style={styles.statValueRow}>
                <Icon name="clock" size={15} color={colors.warmup} />
                <AppText variant="number" style={styles.statValue}>
                  {formatEstimate(entry.estimatedSeconds)}
                </AppText>
              </View>
            </View>
          </View>
          <RoutineGroups groups={entry.groups} />
        </View>
      </View>
      <View style={styles.exercises}>
        {/* The members of a group inside its frame, as on Conferir o treino (mockup 249). */}
        {groupsOf(exercises).map((run) => {
          const cards = exercises
            .slice(run.start, run.start + run.count)
            .map((exercise, offset) => (
              <PlannedExerciseCard
                key={`${exercise.exerciseId}-${run.start + offset}`}
                exercise={exercise}
                index={run.start + offset}
              />
            ));
          const kind = exercises[run.start]?.group?.kind;
          if (run.key === null || !kind) return cards;
          return (
            <GroupFrame
              key={`group-${run.start}`}
              kind={kind}
              count={run.count}
              style={styles.plannedFrame}
            >
              {cards}
            </GroupFrame>
          );
        })}
      </View>
    </View>
  );
}

/** One planned exercise of the day: its name with the group tag, and its sets. */
function PlannedExerciseCard({
  exercise,
  index,
}: {
  exercise: RoutineExerciseDraft;
  index: number;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.plannedCard}>
      <TapExerciseName
        testID={`planned-exercise-title-${index}`}
        name={exercise.exerciseName}
        gap={spacing.md}
        tag={exercise.groupName}
        renderName={(slot) => (
          <AppText variant="heading" {...slot}>
            {exercise.exerciseName}
          </AppText>
        )}
      />
      <View style={styles.sets}>
        <MiniPlates
          kinds={exercise.sets.map((set) => set.kind)}
          marked={techniqueMarks(exercise.sets)}
        />
        <SetsLine sets={exercise.sets} />
      </View>
    </View>
  );
}

/** "Lançar treino neste dia" (mockup 103): dashed surface0 button opening review for a past day. */
function LaunchButton({ date, routineId }: { date: string; routineId: string }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Lançar treino neste dia"
      onPress={() => router.push({ pathname: '/workout/review', params: { date, routineId } })}
      style={({ pressed }) => [styles.launchBtn, pressed && styles.pressed]}
    >
      <Icon name="plus" size={16} color={colors.accent} />
      <AppText variant="label" color={colors.accent} style={styles.footerText}>
        Lançar treino neste dia
      </AppText>
    </Pressable>
  );
}

/**
 * The press guard of the day's cards: registering or undoing an absence swaps the card under the
 * finger, so for a moment after it the buttons of the day take no press (as on the Treinos tab).
 */
type SwapGuard = { guarded: () => boolean; swapped: () => void };

function AbsenceBlock({
  entry,
  date,
  today,
  launchRoutineId,
  guard,
}: {
  entry: AbsenceEntry;
  date: string;
  today: string;
  launchRoutineId: string | null;
  guard: SwapGuard;
}) {
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  const undoing = useRef(false);

  const undo = () => {
    if (undoing.current || guard.guarded()) return;
    undoing.current = true;
    if (!attempt('desfazer falta', () => undoAbsence(db, date))) {
      undoing.current = false;
      return;
    }
    guard.swapped();
    notifyWorkoutsChanged();
    toast.show({ message: 'Falta desfeita' });
  };

  return (
    <View testID="day-absence" style={styles.block}>
      {/* The absence card of the Treinos tab (mockup 167, D33). */}
      <AbsenceCard entry={entry} onUndo={undo} today={date === today} style={styles.flush} />
      {launchRoutineId !== null ? (
        <View style={styles.launchUnderAbsence}>
          <LaunchButton date={date} routineId={launchRoutineId} />
        </View>
      ) : null}
    </View>
  );
}

/** Today's planned routine: the B2 card of the Treinos tab, "Não fui hoje" included (mockup 191). */
function TodayPlannedBlock({
  entry,
  today,
  guard,
}: {
  entry: PlannedEntry;
  today: string;
  guard: SwapGuard;
}) {
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  // Set from the press until the day shows the absence, so a double tap writes and says it once.
  const registering = useRef(false);

  const undoToday = () => {
    if (!attempt('desfazer falta', () => undoAbsence(db, today))) return;
    guard.swapped();
    notifyWorkoutsChanged();
    toast.show({ message: 'Falta desfeita' });
  };

  const markAbsence = () => {
    if (registering.current || guard.guarded()) return;
    registering.current = true;
    if (!attempt('registrar falta', () => registerAbsence(db, today, entry.routineId, today))) {
      registering.current = false;
      return;
    }
    guard.swapped();
    notifyWorkoutsChanged();
    toast.show({ message: 'Falta registrada', action: { label: 'Desfazer', onPress: undoToday } });
  };

  return (
    <View style={styles.block}>
      <PlannedCard
        entry={entry}
        headerLabel="Programada para hoje"
        onStart={() => {
          if (guard.guarded()) return;
          router.push({ pathname: '/workout/review', params: { routineId: entry.routineId } });
        }}
        onAbsence={markAbsence}
      />
    </View>
  );
}

function Rest({
  date,
  past,
  routineId,
}: {
  date: string;
  past: boolean;
  routineId: string | null;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.block}>
      <View style={styles.restCard}>
        <View testID="rest-icon" style={styles.restTile}>
          <Icon name="rest" size={34} color={colors.warmup} />
        </View>
        <AppText variant="heading" color={colors.text}>
          descanso
        </AppText>
        {past ? (
          <AppText variant="label" color={colors.textMuted}>
            Nada foi registrado neste dia.
          </AppText>
        ) : null}
      </View>
      {past && routineId !== null ? (
        <View style={styles.launch}>
          <LaunchButton date={date} routineId={routineId} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * One day of the calendar (mockup 103): inherits the approved cards across all 4 states
 * (done workout mirrors 83 + 82; planned today uses 76 B2; planned future uses 76/77;
 * absence card; rest card preserving BatteryCharging icon).
 */
export function DayView({ day, today }: Props) {
  const db = useDb();
  const data = useMemo(() => readDayData(db, day, today), [db, day, today]);
  // When an absence was last registered or undone here: the card under the finger changed then.
  const swappedAt = useRef(-Infinity);
  const guard: SwapGuard = {
    guarded: () => footClock.now() - swappedAt.current < ACTION_CHANGE_GUARD_MS,
    swapped: () => {
      swappedAt.current = footClock.now();
    },
  };

  useEffect(() => {
    if (data.error !== null) reportError(data.error, { screen: SCREEN, action: 'carregar dia' });
  }, [data]);

  if (day.entries.length === 0) {
    return (
      <Rest date={day.date} past={day.date < today} routineId={data.activeRoutineIds[0] ?? null} />
    );
  }

  return (
    <View>
      {day.entries.map((entry, index) => {
        if (entry.kind === 'workout') {
          return (
            <WorkoutBlock
              key={entry.workoutId}
              entry={entry}
              workout={data.workouts.get(entry.workoutId)}
            />
          );
        }
        if (entry.kind === 'absence') {
          const launchRoutineId = data.activeRoutineIds.includes(entry.routineId)
            ? entry.routineId
            : (data.activeRoutineIds[0] ?? null);
          return (
            <AbsenceBlock
              key={`absence-${index}`}
              entry={entry}
              date={day.date}
              today={today}
              launchRoutineId={launchRoutineId}
              guard={guard}
            />
          );
        }
        if (day.date === today) {
          return (
            <TodayPlannedBlock key={`planned-${index}`} entry={entry} today={today} guard={guard} />
          );
        }
        return (
          <PlannedBlock key={`planned-${index}`} entry={entry} exercises={data.plannedExercises} />
        );
      })}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    block: { marginTop: spacing.md },
    card: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    cardBody: { padding: spacing.md, gap: spacing.sm },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    titleTap: { flex: 1, minHeight: 44, justifyContent: 'center' },
    titleText: { flex: 1 },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: radius.sm,
    },
    badgeText: { fontFamily: fontFamilies.semiBold },
    plannedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line2,
      backgroundColor: colors.surface0,
    },
    wellRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    wellText: { flex: 1 },
    cardFooter: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    cardFooterPressed: { backgroundColor: colors.surface2 },
    footerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    footerText: { fontFamily: fontFamilies.semiBold },
    stats: { flexDirection: 'row', gap: spacing.sm },
    statBox: {
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      gap: 3,
    },
    statBoxWide: { flex: 1.25 },
    statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 },
    statTile: {
      width: 26,
      height: 26,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statValue: { fontSize: 19, lineHeight: 22 },
    statRange: { fontSize: 17, lineHeight: 21 },
    pressed: { opacity: 0.7 },
    line: { marginTop: 2 },
    action: { marginTop: spacing.xs },
    launch: { marginTop: spacing.md },
    // "Lançar treino neste dia" 8 dp under the absence card (mockup 167).
    launchUnderAbsence: { marginTop: spacing.sm },
    flush: { marginTop: 0 },
    launchBtn: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      backgroundColor: colors.surface0,
    },
    exercises: { marginTop: spacing.xs },
    nothingDone: { marginTop: spacing.md },
    // Inside a group the cards sit in the frame (mockup 249).
    plannedFrame: { marginTop: spacing.sm, marginBottom: 0 },
    plannedCard: {
      marginTop: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: 11,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    sets: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    restCard: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 30,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    restTile: {
      width: 64,
      height: 64,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
  });
