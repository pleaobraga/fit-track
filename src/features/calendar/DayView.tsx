import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import {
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
import { formatTime } from '@/domain/dates';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { describeSets } from '@/domain/routines/validate';
import { NOTHING_DONE_TEXT, splitDone } from '@/domain/workouts/doneOnly';
import { formatMinutes } from '@/domain/workouts/estimate';
import type { Workout } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { Tag } from '@/ui/Tag';
import { useToast } from '@/ui/toast/useToast';

import { PlaceLine } from '../places/PlaceLine';
import { PlannedCard } from '../today/PlannedCard';
import { openWorkoutExercise } from '../today/useToday';
import { RoutineGroups } from '../routines/RoutineGroups';
import { MiniPlates } from '../workout/MiniPlates';
import { NotDoneCard } from '../workout/NotDoneCard';
import { StatusMark } from '../workout/StatusMark';
import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { WorkoutExerciseBlock } from '../workout/WorkoutExerciseBlock';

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

/** "18:20 a 19:02, 42 min de 44 previstos"; "horário não informado" when the times were never set. */
function timesLine(entry: WorkoutEntry): string {
  if (!entry.timesKnown) return 'horário não informado';
  const estimate = formatMinutes(entry.estimatedSeconds).replace(/ min$/, '');
  return `${formatTime(entry.startedAt)} a ${formatTime(entry.endedAt ?? entry.startedAt)}, ${formatMinutes(entry.durationMs / SECOND_MS)} de ${estimate} previstos`;
}

/**
 * What was done of an ended workout: the exercises with a work set done, each with its done sets,
 * and under them the card of the others. Without any done, a line says so and the card keeps
 * every exercise at hand.
 */
function DoneExercises({
  workout,
  onOpen,
}: {
  workout: Workout;
  /** Receives the position of the exercise in the whole workout. */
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
              showSetCount={false}
              onPress={() => onOpen(position)}
            />
          ))}
        </View>
      )}
      <NotDoneCard items={notDone} onOpen={onOpen} />
    </>
  );
}

function WorkoutBlock({ entry, workout }: { entry: WorkoutEntry; workout: Workout | undefined }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const inProgress = entry.status === 'in_progress';
  return (
    <View testID={`day-workout-${entry.workoutId}`} style={styles.block}>
      <View style={styles.titleRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/workout/${entry.workoutId}`)}
          style={({ pressed }) => [styles.titleTap, pressed && styles.pressed]}
        >
          <AppText variant="title" numberOfLines={2}>
            {entry.title}
          </AppText>
        </Pressable>
        {inProgress ? null : (
          <IconButton
            icon="chart"
            accessibilityLabel="Ver análise deste treino"
            onPress={() => router.push(`/analysis/workout/${entry.workoutId}`)}
          />
        )}
      </View>
      {entry.placeName === null ? null : (
        <View style={styles.place}>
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
      ) : (
        <>
          <AppText variant="label" color={colors.textSecondary} style={styles.line}>
            {timesLine(entry)}
          </AppText>
          <View style={styles.markRow}>
            {entry.status === 'completed' ? (
              <StatusMark tone="done" label="concluído" />
            ) : (
              <StatusMark tone="incomplete" label="não concluído" />
            )}
          </View>
          {workout ? (
            <DoneExercises
              workout={workout}
              onOpen={(position) => router.push(`/workout/${entry.workoutId}/exercise/${position}`)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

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
      <AppText variant="title" numberOfLines={2}>
        {entry.title}
      </AppText>
      <View style={styles.markRow}>
        <StatusMark tone="planned" label="planejado" />
      </View>
      <View style={styles.estimate}>
        <Icon name="clock" size={16} color={colors.textSecondary} />
        <AppText variant="label" color={colors.textSecondary}>
          {`cerca de ${formatMinutes(entry.estimatedSeconds)}`}
        </AppText>
      </View>
      <RoutineGroups groups={entry.groups} />
      <View style={styles.exercises}>
        {exercises.map((exercise, index) => (
          <View key={`${exercise.exerciseId}-${index}`} style={styles.planned}>
            <View style={styles.head}>
              <AppText variant="heading" numberOfLines={2} style={styles.name}>
                {exercise.exerciseName}
              </AppText>
              <Tag label={exercise.groupName} />
            </View>
            <View style={styles.sets}>
              <MiniPlates kinds={exercise.sets.map((set) => set.kind)} />
              <AppText variant="caption" color={colors.textSecondary}>
                {describeSets(exercise.sets)}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** "Lançar treino neste dia": opens the review of a workout done on that day without the phone at hand. */
function LaunchButton({ date, routineId }: { date: string; routineId: string }) {
  const router = useRouter();
  return (
    <Button
      label="Lançar treino neste dia"
      icon="plus"
      variant="outline"
      onPress={() => router.push({ pathname: '/workout/review', params: { date, routineId } })}
    />
  );
}

function AbsenceBlock({
  entry,
  date,
  launchRoutineId,
}: {
  entry: AbsenceEntry;
  date: string;
  /** The routine to launch a workout of on this day; `null` hides the button (today, or none active). */
  launchRoutineId: string | null;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  // Set from the first press: the day is read again after the undo and this block goes away, so a
  // double tap undoes and says it once. A failed attempt lets the next press try again.
  const undoing = useRef(false);

  const undo = () => {
    if (undoing.current) return;
    undoing.current = true;
    if (!attempt('desfazer falta', () => undoAbsence(db, date))) {
      undoing.current = false;
      return;
    }
    notifyWorkoutsChanged();
    toast.show({ message: 'Falta desfeita' });
  };

  return (
    <View testID="day-absence" style={styles.block}>
      <AppText variant="title" numberOfLines={2}>
        {entry.title}
      </AppText>
      <View style={styles.markRow}>
        <StatusMark tone="absence" label="não fui" />
      </View>
      <AppText variant="label" color={colors.textSecondary} style={styles.line}>
        A ficha passou para o dia seguinte.
      </AppText>
      <View style={styles.action}>
        <Button label="Desfazer falta" icon="undo" variant="outline" onPress={undo} />
      </View>
      {launchRoutineId !== null ? (
        <View style={styles.launch}>
          <LaunchButton date={date} routineId={launchRoutineId} />
        </View>
      ) : null}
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
    <View>
      <View style={styles.rest}>
        <View testID="rest-icon">
          <Icon name="rest" size={40} color={colors.textFaint} />
        </View>
        <AppText variant="heading" color={colors.textSecondary}>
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
 * One day of the calendar: each workout of the day with its times, status and exercises; the
 * planned workout (a card to start it today, the exercises of the variation on a future day); an
 * absence, with the way to undo it; or rest. A past day shows only what happened, and offers to
 * launch a workout on it when it has an absence or nothing at all.
 */
export function DayView({ day, today }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  // The day is a new object each time the calendar reads again, so this reads again with it.
  const data = useMemo(() => readDayData(db, day, today), [db, day, today]);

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
          // The routine that was missed, or the first active one when it was archived since.
          const launchRoutineId = data.activeRoutineIds.includes(entry.routineId)
            ? entry.routineId
            : (data.activeRoutineIds[0] ?? null);
          return (
            <AbsenceBlock
              key={`absence-${index}`}
              entry={entry}
              date={day.date}
              launchRoutineId={launchRoutineId}
            />
          );
        }
        if (day.date === today) {
          return (
            <View key={`planned-${index}`}>
              <AppText variant="label" color={colors.textMuted} style={styles.section}>
                Programada para hoje
              </AppText>
              <PlannedCard
                entry={entry}
                onStart={() =>
                  router.push({
                    pathname: '/workout/review',
                    params: { routineId: entry.routineId },
                  })
                }
              />
            </View>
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
    // The title takes what the chart button leaves (it wraps in two lines, it is not pushed out).
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    titleTap: { flex: 1, minHeight: 44, justifyContent: 'center' },
    pressed: { opacity: 0.6 },
    section: { marginTop: spacing.md },
    line: { marginTop: spacing.xs },
    place: { marginTop: spacing.xs },
    markRow: { flexDirection: 'row', marginTop: spacing.sm },
    action: { marginTop: spacing.lg },
    launch: { marginTop: spacing.sm },
    exercises: { marginTop: spacing.md },
    nothingDone: { marginTop: spacing.md },
    estimate: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
    planned: {
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    name: { flex: 1 },
    sets: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
    rest: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xxl,
      marginTop: spacing.xxl,
    },
  });
