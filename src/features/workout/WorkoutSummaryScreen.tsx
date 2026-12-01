import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import {
  addWorkoutExercises,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import { ValidationError } from '@/db/types';
import { formatTime } from '@/domain/dates';
import { formatClock, formatMinutes } from '@/domain/workouts/estimate';
import { initialSelection } from '@/domain/workouts/selection';
import { elapsedNow } from '@/domain/workouts/timing';
import { workoutTitle } from '@/domain/workouts/titles';
import type { Workout, WorkoutExercise } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';

import { OutlinedAction } from '../routines/OutlinedAction';
import { useNow } from './useNow';
import { notifyWorkoutsChanged } from './useWorkout';
import { WorkoutExerciseBlock } from './WorkoutExerciseBlock';
import { PausedDim, WorkoutTopBar } from './WorkoutTopBar';

const SCREEN = 'Resumo do treino';
const CLOCK_REFRESH_MS = 20_000;
const SECOND_MS = 1000;

/** The exercise in progress: the current one, or the first not skipped when it was skipped. */
function inProgressPosition(workout: Workout): number | null {
  const current = workout.exercises[workout.currentPosition];
  if (current && !current.skipped) return workout.currentPosition;
  const first = workout.exercises.findIndex((exercise) => !exercise.skipped);
  return first === -1 ? null : first;
}

/** The set of the turn of an exercise, when it is a stored set (not one more to be added). */
function setOfTheTurn(exercise: WorkoutExercise): string | null {
  const selection = initialSelection(exercise.sets);
  return selection.type === 'set' ? selection.setId : null;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.fact}>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText variant="number">{children}</AppText>
    </View>
  );
}

/**
 * The workout in progress at a glance: when it started, how long it has taken against the
 * estimate, the rest between sets, and every exercise with its sets. The top and the three facts
 * stay in place while the list scrolls, and the button under it continues the exercise in progress.
 */
export default function WorkoutSummaryScreen({ workout }: { workout: Workout }) {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const now = useNow(CLOCK_REFRESH_MS);

  // Runs a write; a refused one is told to the user, any other failure is reported.
  function attempt(action: string, work: () => void): boolean {
    try {
      work();
      return true;
    } catch (error) {
      if (error instanceof ValidationError) {
        toast.show({ message: error.message });
      } else {
        reportError(error, { screen: SCREEN, action });
      }
      return false;
    }
  }

  const addPicker = usePickerResult((ids) => {
    if (ids.length === 0) return;
    if (attempt('adicionar exercícios', () => addWorkoutExercises(db, workout.id, ids))) {
      notifyWorkoutsChanged();
    }
  });

  const { exercises } = workout;
  const inProgress = inProgressPosition(workout);
  const inProgressExercise = inProgress === null ? null : exercises[inProgress];

  // Remembers the exercise as the one in progress, then opens it.
  const open = (position: number) => {
    if (!attempt('guardar o exercício atual', () => setCurrentPosition(db, workout.id, position))) {
      return;
    }
    router.push(`/workout/${workout.id}/exercise/${position}`);
  };

  const press = (exercise: WorkoutExercise, position: number) => {
    if (!exercise.skipped) {
      open(position);
      return;
    }
    if (attempt('desfazer pulo', () => setExerciseSkipped(db, exercise.id, false))) {
      notifyWorkoutsChanged();
    }
  };

  const estimatedMinutes = formatMinutes(workout.estimatedSeconds).replace(/ min$/, '');

  return (
    <Screen>
      <WorkoutTopBar
        workout={workout}
        left={
          <AppText variant="heading" numberOfLines={1}>
            Resumo do treino
          </AppText>
        }
      />

      <PausedDim paused={workout.pausedAt !== null}>
        <AppText variant="title" numberOfLines={2} style={styles.title}>
          {workoutTitle(workout)}
        </AppText>
        <View style={styles.facts}>
          <Fact label="Início">{formatTime(workout.startedAt)}</Fact>
          <Fact label="Tempo">
            {formatMinutes(elapsedNow(workout, now) / SECOND_MS)}
            <AppText variant="caption" color={colors.textMuted}>
              {` de ${estimatedMinutes}`}
            </AppText>
          </Fact>
          <Fact label="Descanso">{formatClock(workout.restSeconds)}</Fact>
        </View>

        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {exercises.map((exercise, position) => {
            const highlighted = position === inProgress;
            return (
              <WorkoutExerciseBlock
                key={exercise.id}
                exercise={exercise}
                highlighted={highlighted}
                currentSetId={highlighted ? setOfTheTurn(exercise) : null}
                onPress={() => press(exercise, position)}
              />
            );
          })}
          <View style={styles.add}>
            <OutlinedAction
              label="Adicionar exercício"
              icon="plus"
              color={colors.accent}
              onPress={() =>
                addPicker.open({ mode: 'multiple', exclude: exercises.map((e) => e.exerciseId) })
              }
            />
          </View>
        </ScrollView>

        {inProgress !== null && inProgressExercise ? (
          <View style={styles.footer}>
            <Button
              label={`Continuar: ${inProgressExercise.exerciseName}`}
              icon="play"
              variant="primary"
              onPress={() => open(inProgress)}
            />
          </View>
        ) : null}
      </PausedDim>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.md },
  facts: {
    flexDirection: 'row',
    gap: spacing.xxl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line1,
  },
  fact: { gap: 2 },
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.lg },
  add: { marginTop: spacing.lg, alignItems: 'flex-start' },
  footer: { paddingTop: spacing.md },
});
