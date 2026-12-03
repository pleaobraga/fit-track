import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { setWorkoutTimes } from '@/db/repositories/pastWorkouts';
import {
  markWorkoutCompleted,
  reopenWorkout,
  deleteWorkout,
} from '@/db/repositories/workoutLifecycle';
import { getActiveWorkout } from '@/db/repositories/workouts';
import { formatDayMonth, formatTime, weekdayName } from '@/domain/dates';
import { NOTHING_DONE_TEXT, splitDone } from '@/domain/workouts/doneOnly';
import { formatMinutes } from '@/domain/workouts/estimate';
import { workoutShortTitle } from '@/domain/workouts/titles';
import type { Workout } from '@/domain/workouts/types';
import type { Db } from '@/db/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { WorkoutPlaceField } from '@/features/places/WorkoutPlaceField';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { positionInProgress } from './exerciseOrder';
import { Fact } from './Fact';
import { NotDoneCard } from './NotDoneCard';
import { useFootGuard } from './useFootGuard';
import { notifyWorkoutsChanged, useReloadOnWorkoutsChanged } from './useWorkout';
import { WorkoutExerciseBlock } from './WorkoutExerciseBlock';
import { WorkoutTimesSheet } from './WorkoutTimesSheet';
import { TopBarIconButton } from './WorkoutTopBar';

const SCREEN = 'Treino encerrado';
const SECOND_MS = 1000;

/** Whether a workout is in progress, or the error of finding out. */
function readActive(db: Db): { active: boolean; error: unknown } {
  try {
    return { active: getActiveWorkout(db) !== null, error: null };
  } catch (error) {
    return { active: false, error };
  }
}

/**
 * A workout that ended, completed or not: when it happened, the exercises that were done with
 * their done sets (each one opens to correct them), the card of the ones not done (each opens
 * too), and the ways out. An incomplete one can be continued or accepted
 * as completed, unless it was launched for a past day (it can never be continued); either can be
 * deleted, after a confirmation. The time can be set by hand, and is "não informado" until then
 * for a workout launched for a past day.
 */
export default function WorkoutDetailScreen({ workout }: { workout: Workout }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editingTimes, setEditingTimes] = useState(false);
  const [pickingPlace, setPickingPlace] = useState(false);
  // "Cancelar" of the sheet of the places, and of the times, is drawn over the ways out and the
  // exercises: the second tap of a double tap on it, or on a place, must not act on what lies
  // under it once it closes. Nothing guards a screen just opened.
  const guarded = useFootGuard('detail', pickingPlace || editingTimes, { atMount: false });
  // Set at the first press of a way out and kept: the screen is on its way out after it.
  const leaving = useRef(false);
  // Set at the first press of "Salvar" in the sheet; the sheet closes and the screen reads again.
  const savingTimes = useRef(false);

  const completed = workout.status === 'completed';
  const { exercises } = workout;
  const { done, notDone } = splitDone(exercises);
  // The route opens an exercise by its position in the whole workout, done or not.
  const openExercise = (position: number) => {
    if (guarded()) return;
    router.push(`/workout/${workout.id}/exercise/${position}`);
  };

  // Only one workout runs at a time, so an incomplete one cannot be continued while another does.
  const [activeRead, setActiveRead] = useState(() => readActive(db));
  const reloadActive = useCallback(() => setActiveRead(readActive(db)), [db]);
  useFocusEffect(reloadActive);
  useReloadOnWorkoutsChanged(reloadActive);
  useEffect(() => {
    if (activeRead.error !== null) {
      reportError(activeRead.error, { screen: SCREEN, action: 'ler treino em andamento' });
    }
  }, [activeRead]);

  // Runs one way out once; `after` runs when it went through.
  const leave = (action: string, work: () => void, after: () => void) => {
    if (guarded() || leaving.current) return;
    leaving.current = true;
    if (!attempt(action, work)) {
      leaving.current = false;
      return;
    }
    after();
  };

  const continueWorkout = () =>
    leave(
      'continuar treino',
      () => reopenWorkout(db, workout.id),
      () => {
        // The route now shows the summary; the exercise it stopped on opens on top of it.
        notifyWorkoutsChanged();
        const position = positionInProgress(exercises, workout.currentPosition);
        if (position !== null) router.push(`/workout/${workout.id}/exercise/${position}`);
      },
    );

  const markCompleted = () =>
    leave(
      'marcar treino como concluído',
      () => markWorkoutCompleted(db, workout.id),
      () => {
        toast.show({ message: 'Treino marcado como concluído' });
        router.back();
      },
    );

  const confirmDelete = () => {
    setConfirmingDelete(false);
    leave(
      'excluir treino',
      () => deleteWorkout(db, workout.id),
      () => {
        toast.show({ message: 'Treino excluído' });
        router.back();
      },
    );
  };

  const saveTimes = (times: { startedAt: number; endedAt: number }) => {
    if (savingTimes.current) return;
    savingTimes.current = true;
    if (!attempt('ajustar horário', () => setWorkoutTimes(db, workout.id, times))) {
      savingTimes.current = false;
      return;
    }
    notifyWorkoutsChanged();
    setEditingTimes(false);
    toast.show({ message: 'Horário salvo' });
  };

  const openTimes = () => {
    savingTimes.current = false;
    setEditingTimes(true);
  };

  const estimatedMinutes = formatMinutes(workout.estimatedSeconds).replace(/ min$/, '');

  return (
    <Screen>
      <TopBar
        title={completed ? 'Treino concluído' : 'Treino não concluído'}
        onBack={() => router.back()}
        right={
          <TopBarIconButton
            icon="chart"
            label="Ver análise deste treino"
            onPress={() => router.push(`/analysis/workout/${workout.id}`)}
          />
        }
      />

      <ScrollView
        testID="workout-detail-scroll"
        style={styles.fill}
        contentContainerStyle={styles.content}
        // The place sheets are Modals inside this ScrollView in the React tree: by default it eats
        // the first tap on their buttons while the keyboard is open, to close the keyboard.
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="title" numberOfLines={2} style={styles.title}>
          {workoutShortTitle(workout)}
        </AppText>
        <View style={styles.facts}>
          <Fact label="Dia" icon="calendar">
            {`${weekdayName(new Date(workout.startedAt))}, ${formatDayMonth(workout.startedAt)}`}
          </Fact>
          <Fact label="Horário" icon="clock" onPress={openTimes}>
            {workout.timesKnown
              ? `${formatTime(workout.startedAt)} a ${formatTime(workout.endedAt ?? workout.startedAt)}`
              : 'não informado'}
          </Fact>
          {(completed || workout.pastEntry) && workout.timesKnown ? (
            <Fact label="Duração" icon="clock">
              {formatMinutes(workout.elapsedMs / SECOND_MS)}
              <AppText variant="caption" color={colors.textMuted}>
                {` de ${estimatedMinutes}`}
              </AppText>
            </Fact>
          ) : null}
        </View>
        <View style={styles.place}>
          <WorkoutPlaceField
            workout={workout}
            screen={SCREEN}
            onOpenChange={setPickingPlace}
            guarded={guarded}
          />
        </View>

        {done.length === 0 ? (
          <AppText variant="label" color={colors.textMuted} style={styles.nothingDone}>
            {NOTHING_DONE_TEXT}
          </AppText>
        ) : (
          done.map(({ exercise, position }) => (
            <WorkoutExerciseBlock
              key={exercise.id}
              exercise={exercise}
              highlighted={false}
              undoableSkip={false}
              showSetCount={false}
              onPress={() => openExercise(position)}
            />
          ))
        )}
        <NotDoneCard items={notDone} onOpen={openExercise} />

        <View style={styles.ways}>
          {completed ? null : (
            <>
              {activeRead.active || workout.pastEntry ? null : (
                <Button
                  label="Continuar treino"
                  icon="play"
                  variant="primary"
                  onPress={continueWorkout}
                />
              )}
              <Button
                label="Marcar como concluído"
                icon="check"
                variant="tonal"
                onPress={markCompleted}
              />
            </>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!guarded()) setConfirmingDelete(true);
            }}
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
          >
            <Icon name="trash" size={17} color={colors.danger} />
            <AppText variant="label" color={colors.danger}>
              Excluir treino
            </AppText>
          </Pressable>
        </View>
      </ScrollView>

      <WorkoutTimesSheet
        visible={editingTimes}
        date={workout.date}
        startedAt={workout.timesKnown ? workout.startedAt : null}
        endedAt={workout.timesKnown ? workout.endedAt : null}
        onSave={saveTimes}
        onClose={() => setEditingTimes(false)}
      />

      <ConfirmDialog
        visible={confirmingDelete}
        title="Excluir treino?"
        message="O treino será apagado como se não tivesse acontecido. Isso não tem volta."
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fill: { flex: 1 },
    content: { paddingBottom: spacing.lg },
    title: { marginTop: spacing.md },
    facts: {
      flexDirection: 'row',
      gap: spacing.xxl,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    // Under the facts, with the same bottom border: the four do not fit in a row of 360 dp.
    place: {
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    nothingDone: { marginTop: spacing.md },
    ways: { marginTop: spacing.lg, gap: spacing.sm },
    // Apart from the other ways out, and quiet: deleting has no way back.
    delete: {
      minHeight: 44,
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    pressed: { opacity: 0.6 },
  });
