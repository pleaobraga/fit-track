import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import ReorderableList, { type ReorderableListReorderEvent } from 'react-native-reorderable-list';

import { useDb } from '@/db/DbProvider';
import {
  addWorkoutExercises,
  applyWorkoutEdits,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import { formatTime } from '@/domain/dates';
import { formatClockTime } from '@/domain/duration';
import { formatMinutes } from '@/domain/workouts/estimate';
import { isDone, isWorkoutComplete } from '@/domain/workouts/progress';
import { initialSelection } from '@/domain/workouts/selection';
import { elapsedNow } from '@/domain/workouts/timing';
import { workoutTitleParts } from '@/domain/workouts/titles';
import type { Workout, WorkoutExercise } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { WorkoutPlaceField } from '@/features/places/WorkoutPlaceField';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { HeaderButton } from '@/ui/HeaderButton';
import { Icon, type IconName } from '@/ui/Icon';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';

import { OutlinedAction } from '../routines/OutlinedAction';
import { positionInProgress } from './exerciseOrder';
import { ReviewExerciseRow } from './ReviewExerciseRow';
import { useFinishWorkout } from './useFinishWorkout';
import { useFootGuard } from './useFootGuard';
import { useNow } from './useNow';
import { notifyWorkoutsChanged } from './useWorkout';
import { useWorkoutEditDraft, type EditRow } from './useWorkoutEditDraft';
import { SAVE_SETS_TEXT } from '@/domain/routines/saveSets';
import { useSaveSets } from './saveSets/useSaveSets';
import { WorkoutExerciseBlock } from './WorkoutExerciseBlock';
import { GroupedBlocks } from '@/features/groups/GroupedBlocks';
import {
  DraggableGroupFrame,
  listRowsOf,
  rowMove,
  useGroupSheets,
} from '@/features/groups/groupRows';
import { PausedDim, ResumeWorkoutFoot, TopBarIconButton, WorkoutTopBar } from './WorkoutTopBar';

const SCREEN = 'Resumo do treino';
const CLOCK_REFRESH_MS = 20_000;
const SECOND_MS = 1000;

/** The set of the turn of an exercise, when it is a stored set (not one more to be added). */
function setOfTheTurn(exercise: WorkoutExercise): string | null {
  const selection = initialSelection(exercise.sets);
  return selection.type === 'set' ? selection.setId : null;
}

function Fact({
  label,
  icon,
  iconColor,
  wide = false,
  children,
}: {
  label: string;
  icon: IconName;
  iconColor: string;
  /** Wider than the others: "49 min de 49" fits beside its icon (mockup 143). */
  wide?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.fact, wide && styles.factWide]}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <View style={styles.factValueRow}>
        <Icon name={icon} size={14} color={iconColor} />
        <AppText variant="number" numberOfLines={1} style={styles.factValue}>
          {children}
        </AppText>
      </View>
    </View>
  );
}

/**
 * The workout in progress at a glance: when it started, how long it has taken against the
 * estimate, the rest between sets, and every exercise with its sets. The top and the three facts
 * stay in place while the list scrolls, and the button under it continues the exercise in
 * progress, or ends the workout once everything is done.
 *
 * The pencil in the top bar turns on the edit mode: the exercises become short rows that can be
 * dragged, swapped, removed and added, in a draft that "Salvar alterações" writes at once. Turning
 * the pencil off, or going back, drops the draft; so does the summary gaining focus again.
 */
export default function WorkoutSummaryScreen({ workout }: { workout: Workout }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const now = useNow(CLOCK_REFRESH_MS);

  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  // "Atualizar as séries/cargas da ficha" at the foot of the open loads (mockup 212 · Tela 2).
  const saveSets = useSaveSets(workout, SCREEN);
  const saveSetsFoot = (workoutExerciseId: string) => {
    const item = saveSets.itemFor(workoutExerciseId);
    return item === null
      ? undefined
      : {
          label: SAVE_SETS_TEXT.button[item.offer.kind],
          onPress: () => saveSets.open(workoutExerciseId),
        };
  };
  const draft = useWorkoutEditDraft(workout);
  const { editing, discard } = draft;
  const { finish } = useFinishWorkout(workout);
  const [endAsked, setEndAsked] = useState(false);
  const [pickingPlace, setPickingPlace] = useState(false);
  const paused = workout.pausedAt !== null;
  // "Cancelar" of the sheet of the places and "Continuar treino" when paused are drawn where the
  // foot is: the second tap of a double tap on them must not act on what lies under once closed.
  // Nothing guards a screen just opened: the button that opened it is on another screen.
  const guarded = useFootGuard('summary', pickingPlace || paused, { atMount: false });

  // The row whose exercise the picker is going to replace.
  const swapping = useRef<string | null>(null);
  // The picker is on top of the summary: the focus comes back from it with the draft kept.
  const pickerOpen = useRef(false);
  // Set at the first press of "Salvar alterações" and kept until the edit mode is turned on again:
  // the edits are written once, even when the button is pressed twice before the screen changes.
  const saving = useRef(false);

  const swapPicker = usePickerResult((ids) => {
    const key = swapping.current;
    swapping.current = null;
    const [id] = ids;
    if (key === null || id === undefined) return;
    try {
      draft.replace(key, id);
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'trocar exercício' });
    }
  });
  const addPicker = usePickerResult((ids) => {
    if (ids.length === 0) return;
    if (editing) {
      try {
        draft.add(ids);
      } catch (error) {
        reportError(error, { screen: SCREEN, action: 'adicionar exercícios' });
      }
      return;
    }
    if (attempt('adicionar exercícios', () => addWorkoutExercises(db, workout.id, ids))) {
      notifyWorkoutsChanged();
    }
  });

  // The edit mode belongs to the screen: it starts off whenever the summary gains focus, except
  // coming back from the picker it opened itself.
  useFocusEffect(
    useCallback(() => {
      if (pickerOpen.current) pickerOpen.current = false;
      else discard();
    }, [discard]),
  );
  useFocusEffect(
    useCallback(() => {
      if (!editing) return undefined;
      // The hardware back button leaves the edit mode and drops the draft.
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        discard();
        return true;
      });
      return () => subscription.remove();
    }, [editing, discard]),
  );

  const { exercises } = workout;
  const inProgress = positionInProgress(exercises, workout.currentPosition);
  const inProgressExercise = inProgress === null ? null : exercises[inProgress];

  // Remembers the exercise as the one in progress, then opens it.
  const open = (position: number) => {
    if (guarded()) return;
    if (!attempt('guardar o exercício atual', () => setCurrentPosition(db, workout.id, position))) {
      return;
    }
    router.push(`/workout/${workout.id}/exercise/${position}`);
  };

  const press = (exercise: WorkoutExercise, position: number) => {
    if (guarded()) return;
    if (!exercise.skipped) {
      open(position);
      return;
    }
    if (attempt('desfazer pulo', () => setExerciseSkipped(db, exercise.id, false))) {
      notifyWorkoutsChanged();
    }
  };

  const toggleEditing = () => {
    if (editing) {
      discard();
      return;
    }
    saving.current = false;
    draft.start();
  };

  const save = () => {
    if (guarded() || saving.current) return;
    saving.current = true;
    if (!draft.changed) {
      discard();
      toast.warn({ message: 'Nada mudou' });
      return;
    }
    const saved = attempt('salvar alterações', () =>
      applyWorkoutEdits(db, workout.id, draft.toEdits(), draft.inProgressWorkoutExerciseId()),
    );
    if (!saved) {
      saving.current = false;
      return;
    }
    discard();
    notifyWorkoutsChanged();
  };

  const rowIds = draft.rows.map((row) => row.exerciseId);
  // The edit list keeps the groups of today: a group is one row, dragged whole (mockup 245).
  const editRows = listRowsOf(draft.rows, (row) => row.key);
  const groupSheets = useGroupSheets(draft.rows, (row) => row.exerciseName, draft);
  const renderEditRow = (item: EditRow, inner: boolean) => (
    <ReviewExerciseRow
      key={item.key}
      exercise={item}
      inner={inner}
      highlighted={item.inProgress}
      skipped={item.skipped}
      onSwap={
        item.hasDoneSet
          ? undefined
          : () =>
              openPicker(() => {
                swapping.current = item.key;
                swapPicker.open({ mode: 'single', exclude: rowIds });
              })
      }
      onRemove={
        item.hasDoneSet || draft.rows.length <= 1
          ? undefined
          : () => {
              if (!guarded()) draft.remove(item.key);
            }
      }
    />
  );
  const openPicker = (open: () => void) => {
    if (guarded()) return;
    pickerOpen.current = true;
    open();
  };

  // Exercises with every set done, for the label of the list (mockup 148, D9).
  const doneCount = exercises.filter(
    (exercise) => !exercise.skipped && exercise.sets.length > 0 && exercise.sets.every(isDone),
  ).length;
  const summaryPanel = (
    <View style={styles.panel}>
      <TapRoutineTitle
        testID="summary-routine-title"
        parts={workoutTitleParts(workout)}
        numberOfLines={3}
      />
      <WorkoutPlaceField
        workout={workout}
        screen={SCREEN}
        onOpenChange={setPickingPlace}
        guarded={guarded}
      />
      <View style={styles.facts}>
        <Fact label="Início" icon="play" iconColor={colors.accent}>
          {formatTime(workout.startedAt)}
        </Fact>
        <Fact label="Tempo" icon="clock" iconColor={colors.warmup} wide>
          {/* Only the time done, never against the estimate (mockup 178). */}
          {formatMinutes(elapsedNow(workout, now) / SECOND_MS)}
        </Fact>
        <Fact label="Descanso" icon="timer" iconColor={colors.accent}>
          {formatClockTime(workout.restSeconds)}
        </Fact>
      </View>
    </View>
  );

  return (
    <Screen>
      <WorkoutTopBar
        workout={workout}
        hidePause={editing}
        left={
          <AppText variant="heading" numberOfLines={1}>
            Resumo do treino
          </AppText>
        }
        actions={
          <>
            <TopBarIconButton
              icon="edit"
              label="Editar exercícios"
              active={editing}
              onPress={toggleEditing}
            />
            {editing ? (
              <HeaderButton
                label="Salvar"
                accessibilityLabel="Salvar alterações"
                icon="check"
                onPress={save}
              />
            ) : null}
          </>
        }
      />

      <PausedDim paused={workout.pausedAt !== null}>
        {editing ? (
          <ReorderableList
            testID="summary-edit-list"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View>
                {summaryPanel}
                {/* "EXERCÍCIOS" and "Juntar", as on Conferir o treino (mockup 245 · Tela 4). */}
                <View style={styles.editHead}>
                  <AppText variant="label" color={colors.textMuted} style={styles.editLabel}>
                    EXERCÍCIOS
                  </AppText>
                  {groupSheets.canJoin ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        if (!guarded()) groupSheets.openJoin();
                      }}
                      style={({ pressed }) => [styles.join, pressed && styles.joinPressed]}
                    >
                      <Icon name="link" size={15} color={colors.accent} />
                      <AppText variant="label" color={colors.accent}>
                        Juntar
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            }
            data={editRows}
            keyExtractor={(row) => row.id}
            onReorder={({ from, to }: ReorderableListReorderEvent) => {
              const move = rowMove(editRows, from, to);
              if (move === null) return;
              if ('group' in move) draft.moveGroup(move.group, move.toIndex);
              else draft.move(move.from, move.to);
            }}
            renderItem={({ item: row }) =>
              row.key === null ? (
                renderEditRow(draft.rows[row.start]!, false)
              ) : (
                <DraggableGroupFrame
                  kind={draft.rows[row.start]?.group?.kind ?? 'bi_set'}
                  count={row.count}
                  onPress={() => groupSheets.openGroup(row.key!)}
                >
                  {draft.rows
                    .slice(row.start, row.start + row.count)
                    .map((item) => renderEditRow(item, true))}
                </DraggableGroupFrame>
              )
            }
          />
        ) : (
          <ScrollView
            testID="workout-summary-scroll"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {summaryPanel}
            <AppText variant="label" color={colors.textMuted} style={styles.listLabel}>
              {`EXERCÍCIOS (${doneCount} DE ${exercises.length} ${doneCount === 1 ? 'FEITO' : 'FEITOS'})`}
            </AppText>
            <GroupedBlocks
              live
              entries={exercises.map((exercise, position) => ({ exercise, position }))}
              render={({ exercise, position }, inner) => {
                const highlighted = position === inProgress;
                return (
                  <WorkoutExerciseBlock
                    key={exercise.id}
                    exercise={exercise}
                    inner={inner}
                    highlighted={highlighted}
                    currentSetId={highlighted ? setOfTheTurn(exercise) : null}
                    onPress={() => press(exercise, position)}
                    saveSets={saveSetsFoot(exercise.id)}
                  />
                );
              }}
            />
            <View style={styles.add}>
              <OutlinedAction
                label="Adicionar exercício"
                icon="plus"
                color={colors.accent}
                onPress={() =>
                  openPicker(() =>
                    addPicker.open({
                      mode: 'multiple',
                      exclude: exercises.map((e) => e.exerciseId),
                    }),
                  )
                }
              />
            </View>
          </ScrollView>
        )}
      </PausedDim>

      {paused ? (
        <ResumeWorkoutFoot workout={workout} />
      ) : editing ? (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={() => openPicker(() => addPicker.open({ mode: 'multiple', exclude: rowIds }))}
            style={({ pressed }) => [styles.addFoot, pressed && styles.addFootPressed]}
          >
            <Icon name="plus" size={18} color={colors.accent} />
            <AppText variant="heading" color={colors.accent}>
              Adicionar exercício
            </AppText>
          </Pressable>
        </View>
      ) : isWorkoutComplete(exercises) ? (
        <View style={styles.footer}>
          <Button
            label="Encerrar treino"
            icon="finish"
            variant="primary"
            onPress={() => {
              if (!guarded()) setEndAsked(true);
            }}
          />
        </View>
      ) : inProgress !== null && inProgressExercise ? (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Continuar: ${inProgressExercise.exerciseName}`}
            onPress={() => open(inProgress)}
            style={({ pressed }) => [styles.continue, pressed && styles.continuePressed]}
          >
            <Icon name="play" size={18} color={colors.onAccent} />
            <View style={styles.continueText}>
              <AppText variant="label" color={colors.onAccent} style={styles.continueCaption}>
                Continuar
              </AppText>
              <AppText variant="heading" color={colors.onAccent} numberOfLines={1}>
                {inProgressExercise.exerciseName}
              </AppText>
            </View>
          </Pressable>
        </View>
      ) : null}

      {saveSets.sheet}
      {editing ? groupSheets.sheets : null}

      <ConfirmDialog
        visible={endAsked}
        title="Encerrar o treino?"
        confirmLabel="Encerrar"
        cancelLabel="Cancelar"
        onConfirm={() => {
          setEndAsked(false);
          finish();
        }}
        onCancel={() => setEndAsked(false)}
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    panel: {
      marginTop: spacing.sm,
      marginBottom: spacing.xs,
      padding: spacing.md,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      gap: spacing.sm,
    },
    facts: { flexDirection: 'row', gap: 6 },
    fact: {
      flex: 1,
      paddingHorizontal: 8,
      paddingVertical: 7,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      gap: 2,
    },
    factWide: { flex: 4 / 3 },
    factValueRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    factValue: { flexShrink: 1, fontSize: 16, lineHeight: 20 },
    list: { flex: 1 },
    listContent: { paddingBottom: spacing.lg },
    add: { marginTop: spacing.lg, alignItems: 'flex-start' },
    addFoot: {
      minHeight: 50,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      backgroundColor: colors.surface0,
    },
    addFootPressed: { opacity: 0.8 },
    footer: { paddingTop: spacing.md },
    listLabel: { marginTop: spacing.md, fontSize: 12, lineHeight: 17, letterSpacing: 0.6 },
    editHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.xs,
      paddingLeft: spacing.xs,
    },
    editLabel: { fontSize: 12, lineHeight: 17, letterSpacing: 0.6 },
    // 48 dp to touch, drawn as a text link at the right of the label (as on Conferir o treino).
    join: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.md,
    },
    joinPressed: { backgroundColor: colors.surface1 },
    // "Continuar" small over the exercise's name, the ▷ before them (mockup 168 · Option 2).
    continue: {
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: 18,
      borderRadius: radius.lg,
      backgroundColor: colors.accentFill,
    },
    continuePressed: { opacity: 0.8 },
    continueText: { flex: 1, minWidth: 0 },
    continueCaption: { fontSize: 12, lineHeight: 16, opacity: 0.8 },
  });
