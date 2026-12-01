import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { getSettings } from '@/db/repositories/settings';
import {
  replaceWorkoutExercise,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import { ValidationError } from '@/db/types';
import { formatLoad } from '@/domain/load';
import { describeSetCount, isDone } from '@/domain/workouts/progress';
import { reportError } from '@/errors/reportError';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';
import { useToast } from '@/ui/toast/useToast';

import { OutlinedAction } from '../routines/OutlinedAction';
import { ExerciseNav } from './ExerciseNav';
import { positionAfterSkip } from './exerciseOrder';
import { NumberPad } from './NumberPad';
import { parsePadValue, pressKey, type PadKey, type PadMode } from './numberPadInput';
import { PlateBar } from './PlateBar';
import { SetCard, type Editing } from './SetCard';
import { useLogSet } from './useLogSet';
import { notifyWorkoutsChanged } from './useWorkout';
import { PausedDim, WorkoutTopBar } from './WorkoutTopBar';

const SCREEN = 'Registrar série';

/** The number pad open for one field: what is typed, and whether the next key starts it over. */
type Pad = { field: PadMode; text: string; fresh: boolean };

/** A number as the pad shows it: "62,5" for a load, whole digits for repetitions. */
function padText(field: PadMode, value: number): string {
  return field === 'load' ? formatLoad(value) : String(value);
}

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** "4 séries: 1 aquec. + 3 trab." with each count in the colour of its kind. */
function SetCount({ sets }: { sets: { kind: 'warmup' | 'work' }[] }) {
  const [head = '', counts = ''] = describeSetCount(sets).split(': ');
  const parts = counts.split(' + ');
  return (
    <AppText variant="label" color={colors.textSecondary}>
      {`${head}: `}
      {parts.map((part, index) => (
        <AppText
          key={part}
          variant="label"
          color={part.endsWith('aquec.') ? colors.warmup : colors.accent}
        >
          {index > 0 ? ' + ' : ''}
          {part}
        </AppText>
      ))}
    </AppText>
  );
}

/**
 * The heart of the app: the set of the turn of one exercise, with its row of sets, the load and
 * the reps to write down, and the button that records them.
 */
export default function LogSetScreen() {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string | string[]; position?: string | string[] }>();
  const workoutId = firstParam(params.id);
  const position = Number(firstParam(params.position));
  const logSet = useLogSet(workoutId, position);
  const { exercise, workout } = logSet;
  const stepGrams = useMemo(() => getSettings(db).loadStepGrams, [db]);
  const [pad, setPad] = useState<Pad | null>(null);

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

  // The exercise the user is on is the one a workout opened later continues from.
  const missing = exercise === null;
  useEffect(() => {
    if (missing) return;
    try {
      setCurrentPosition(db, workoutId, position);
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'guardar o exercício atual' });
    }
  }, [db, workoutId, position, missing]);

  const swapPicker = usePickerResult((ids) => {
    const [exerciseId] = ids;
    if (exercise === null || exerciseId === undefined) return;
    if (attempt('trocar exercício', () => replaceWorkoutExercise(db, exercise.id, exerciseId))) {
      notifyWorkoutsChanged();
    }
  });

  const padOpen = pad !== null;
  useFocusEffect(
    useCallback(() => {
      if (!padOpen) return undefined;
      // The hardware back button closes the pad without writing the number.
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setPad(null);
        return true;
      });
      return () => subscription.remove();
    }, [padOpen]),
  );

  // Not found (the workout, or an exercise at that position): there is nothing to record.
  useEffect(() => {
    if (missing) router.back();
    // `router` may be a new object on every render; only the exercise being missing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (exercise === null || workout === null) {
    return <Screen>{null}</Screen>;
  }

  const openPad = (field: PadMode) => {
    const value = field === 'load' ? logSet.loadGrams : logSet.reps;
    setPad({ field, text: value === null ? '' : padText(field, value), fresh: true });
  };
  const pressPadKey = (key: PadKey) =>
    setPad((open) =>
      open
        ? { ...open, text: pressKey(open.text, key, open.field, open.fresh), fresh: false }
        : open,
    );
  const padValue = pad ? parsePadValue(pad.text, pad.field) : null;
  const confirmPad = () => {
    if (!pad || padValue === null) return;
    if (pad.field === 'load') logSet.setLoad(padValue);
    else logSet.setReps(padValue);
    setPad(null);
  };

  // While the pad is open, the stepper buttons of its field act on the number being typed, and
  // the next digit then starts over; nothing is written to the field until OK.
  const stepPad = (value: number) =>
    setPad((open) => (open ? { ...open, text: padText(open.field, value), fresh: true } : open));
  const editing: Editing | null = pad
    ? {
        field: pad.field,
        text: pad.text,
        value: padValue ?? (pad.field === 'load' ? logSet.loadGrams : logSet.reps),
        onChange: stepPad,
      }
    : null;
  const kindWord = logSet.kind === 'warmup' ? 'aquecimento' : 'trabalho';

  // Another exercise takes the place of this screen, so the way back stays the summary.
  const goTo = (target: number) => router.replace(`/workout/${workoutId}/exercise/${target}`);
  const skip = () => {
    if (!attempt('pular exercício', () => setExerciseSkipped(db, exercise.id, true))) return;
    notifyWorkoutsChanged();
    const target = positionAfterSkip(workout.exercises, position);
    if (target === null) router.back();
    else goTo(target);
  };
  const swapAllowed = !exercise.sets.some(isDone);

  return (
    <Screen>
      <WorkoutTopBar
        workout={workout}
        left={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Resumo do treino"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
          >
            <Icon name="back" size={17} />
            <AppText variant="label">Resumo do treino</AppText>
          </Pressable>
        }
      />

      <PausedDim paused={workout.pausedAt !== null}>
        <ScrollView style={styles.fill} keyboardShouldPersistTaps="handled">
          <View style={styles.heading}>
            {pad ? (
              <AppText variant="label" color={colors.textSecondary} style={styles.fill}>
                {`${exercise.exerciseName}, ${logSet.ordinal}ª série de ${kindWord}`}
              </AppText>
            ) : (
              <AppText variant="label" color={colors.textSecondary} style={styles.fill}>
                {`Exercício ${position + 1} de ${workout.exercises.length}`}
              </AppText>
            )}
            <Tag label={exercise.groupName} />
          </View>

          {pad ? null : (
            <>
              <AppText variant="title" numberOfLines={2}>
                {exercise.exerciseName}
              </AppText>
              <View style={styles.counts}>
                <View style={styles.fill}>
                  <SetCount sets={exercise.sets} />
                </View>
                {logSet.canToggleLast ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      logSet.showLast ? 'Esconder a última vez' : 'Mostrar a última vez'
                    }
                    onPress={logSet.toggleLast}
                    style={[styles.toggle, logSet.showLast && styles.toggleOn]}
                  >
                    <Icon
                      name="history"
                      size={18}
                      color={logSet.showLast ? colors.accent : colors.textMuted}
                    />
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.bar}>
                <PlateBar
                  items={logSet.items}
                  size="large"
                  lastLabel={logSet.lastLabel}
                  onPressItem={logSet.pressItem}
                />
              </View>
            </>
          )}

          <View style={styles.card}>
            <SetCard
              logSet={logSet}
              stepGrams={stepGrams}
              editing={editing}
              onPressValue={openPad}
            />
          </View>
        </ScrollView>

        {pad ? (
          <View style={styles.pad}>
            <NumberPad
              mode={pad.field}
              canConfirm={padValue !== null}
              onKey={pressPadKey}
              onConfirm={confirmPad}
            />
          </View>
        ) : (
          <View style={styles.footer}>
            <ExerciseNav exercises={workout.exercises} position={position} onGo={goTo} />
            <View style={styles.actions}>
              <OutlinedAction
                label="Trocar exercício"
                icon="swap"
                fill
                disabled={!swapAllowed}
                onPress={() =>
                  swapPicker.open({
                    mode: 'single',
                    exclude: workout.exercises.map((item) => item.exerciseId),
                  })
                }
              />
              <OutlinedAction label="Pular" icon="skip" fill onPress={skip} />
            </View>
          </View>
        )}
      </PausedDim>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  summary: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  pressed: { backgroundColor: colors.surface2 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  counts: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  toggle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleOn: { borderColor: colors.accent },
  bar: { marginTop: spacing.sm, marginBottom: spacing.lg },
  card: { marginTop: spacing.md },
  // The pad runs to the edges of the screen, outside the padding of the screen itself.
  footer: { gap: spacing.md, paddingTop: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  pad: { marginHorizontal: -spacing.xl, marginBottom: -spacing.xl },
});
