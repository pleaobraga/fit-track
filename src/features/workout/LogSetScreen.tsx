import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { useDb } from '@/db/DbProvider';
import { getSettings, pauseDefaults as pauseDefaultsOf } from '@/db/repositories/settings';
import { separateGroupToday } from '@/db/repositories/workoutParts';
import { EXTRAS } from '@/domain/techniques/catalog';
import { ordinalPart, warmupQuestion } from '@/domain/techniques/text';
import type { ExtraKind } from '@/domain/techniques/types';
import {
  replaceWorkoutExercise,
  setCurrentPosition,
  SWAP_REFUSED_MESSAGE,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import { formatLoad } from '@/domain/load';
import { settingsSummary } from '@/domain/machineSettings';
import type { Measure } from '@/domain/measure';
import { isDone, isExerciseDone } from '@/domain/workouts/progress';
import { workoutShortTitle } from '@/domain/workouts/titles';
import type { Workout } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { MachineSettingsSheet } from '@/features/places/MachineSettingsSheet';
import { useMachineSettings } from '@/features/places/useMachineSettings';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ReadWhole } from '@/ui/fullText/ReadWhole';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { LOAD_TYPE_OPTIONS } from '@/ui/loadTypeOptions';
import { OptionSheet, type Option } from '@/ui/OptionSheet';
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';
import { slopTo48 } from '@/ui/touch';

import { ExerciseDoneCard } from './ExerciseDoneCard';
import {
  nextPendingPosition,
  nextPosition,
  positionAfterSkip,
  previousPosition,
} from './exerciseOrder';
import { exerciseMenuOptions, type ExerciseMenuAction } from './exerciseMenu';
import { footAction } from './footAction';
import { ACTION_CHANGE_GUARD_MS, footClock, LogSetFoot } from './LogSetFoot';
import {
  digitsFromSeconds,
  parsePadValue,
  pressKey,
  type PadKey,
  type PadMode,
} from './numberPadInput';
import { PlateBar, type PlateAnchor } from './PlateBar';
import { RemoveSetOverlay } from './RemoveSetOverlay';
import { SaveSetsButton } from './saveSets/SaveSetsButton';
import { useSaveSets } from './saveSets/useSaveSets';
import { kindColor, SetCard } from './SetCard';
import { WORDS } from './valueFields';
import { SetCountText } from './SetCountText';
import { useFinishWorkout } from './useFinishWorkout';
import { PauseSecondsSheet } from '../techniques/PauseSecondsSheet';
import { GroupTag } from '../groups/GroupTag';
import { groupOnScreen } from '../groups/groupOnScreen';
import { RoundSheet } from '../groups/RoundSheet';
import { ShowIfFits } from '../groups/ShowIfFits';
import { TechniqueSheet, type TechniqueTab } from '../techniques/TechniqueSheet';
import { useKeepAwakeWhile } from './useKeepAwakeWhile';
import { BAR_GAP, needsTight } from './tightCard';
import { useLogSet } from './useLogSet';
import { notifyWorkoutsChanged } from './useWorkout';
import { startWriteCooldown, writeCooldownActive } from './writeCooldown';
import { ValueEditScreen } from './ValueEditScreen';
import { PausedDim, ResumeWorkoutFoot, WorkoutTopBar } from './WorkoutTopBar';

const SCREEN = 'Registrar série';

/** How the sheet of "Como medir esta série" names the two measures. */
const MEASURE_OPTIONS: Option<Measure>[] = [
  { value: 'reps', label: 'Repetições', icon: 'repeat' },
  { value: 'time', label: 'Tempo', icon: 'clock' },
];

/** The edit screen open for one field: what is typed, and whether the next key starts it over. */
type Pad = {
  field: PadMode;
  text: string;
  fresh: boolean;
  /** The edit screen notes the number of this extra of the strip instead of a field of the card. */
  extra?: ExtraKind;
};

/** A tag of about 22 dp reaches 48 dp to touch. */
const TAG_SLOP = { top: 13, bottom: 13 };

/** A number as the pad holds it: "62,5" for a load, whole digits for repetitions, the digits that type the clock for a time (62 s is "102"). */
function padText(field: PadMode, value: number): string {
  if (field === 'seconds') return digitsFromSeconds(value);
  return field === 'load' ? formatLoad(value) : String(value);
}

/**
 * "Encerrar o treino?", asked before the workout ends from the foot of the screen. Apart from the
 * screen because ending needs the workout, which the screen only has once it is loaded.
 */
function EndWorkoutDialog({
  workout,
  visible,
  onClose,
}: {
  workout: Workout;
  visible: boolean;
  onClose: () => void;
}) {
  const { finish } = useFinishWorkout(workout);
  return (
    <ConfirmDialog
      visible={visible}
      title="Encerrar o treino?"
      confirmLabel="Encerrar"
      cancelLabel="Cancelar"
      onConfirm={() => {
        onClose();
        finish();
      }}
      onCancel={onClose}
    />
  );
}

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * The heart of the app: the set of the turn of one exercise, with its row of sets, the load and
 * the reps to write down, and at the foot the one button that does the next thing.
 */
export default function LogSetScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[]; position?: string | string[] }>();
  const workoutId = firstParam(params.id);
  const position = Number(firstParam(params.position));
  const logSet = useLogSet(workoutId, position);
  useKeepAwakeWhile(logSet.stopwatch.running);
  // The screen stays on while a short pause counts down between two parts.
  useKeepAwakeWhile(logSet.pause !== null, 'short-pause');
  const { exercise, workout } = logSet;
  const stepGrams = useMemo(() => getSettings(db).loadStepGrams, [db]);
  const pauseDefaults = useMemo(() => pauseDefaultsOf(getSettings(db)), [db]);
  const [pad, setPad] = useState<Pad | null>(null);
  // The exercise menu, and the question that "Pular exercício" asks before skipping.
  const [menuOpen, setMenuOpen] = useState(false);
  const [skipAsked, setSkipAsked] = useState(false);
  const [endAsked, setEndAsked] = useState(false);
  const [measureOpen, setMeasureOpen] = useState(false);
  const [loadTypeOpen, setLoadTypeOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  // The technique sheet, open on one of its tabs; and the "+" of the strip ("Parte" or "Extra").
  const [techniqueTab, setTechniqueTab] = useState<TechniqueTab | null>(null);
  // "Trocar para aquecimento?" (mockup 252 · opção 1).
  const [warmupAsked, setWarmupAsked] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [roundOpen, setRoundOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // The machine settings of the exercise at the place of the workout (null: without place), read with the
  // screen so the dot and the menu line are ready before the sheet opens.
  const machine = useMachineSettings(
    exercise?.exerciseId ?? null,
    workout?.placeId ?? null,
    SCREEN,
  );
  // "Atualizar as séries/cargas da ficha" under the card of a done exercise (mockups 215 and 216).
  const saveSets = useSaveSets(workout, SCREEN);
  // The plate held to remove its set, and where it is in the window once it is measured.
  const [armed, setArmed] = useState<{ key: string; anchor: PlateAnchor | null } | null>(null);

  const attempt = useAttempt(SCREEN);
  const toast = useToast();

  // An ended workout opened to correct its sets: no clock to pause, and no exercise to move.
  const ended = workout !== null && workout.status !== 'in_progress';

  // The exercise the user is on is the one a workout opened later continues from. An ended
  // workout keeps the one it stopped on.
  const missing = exercise === null;
  useEffect(() => {
    if (missing || ended) return;
    try {
      setCurrentPosition(db, workoutId, position);
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'guardar o exercício atual' });
    }
  }, [db, workoutId, position, missing, ended]);

  const swapPicker = usePickerResult((ids) => {
    const [exerciseId] = ids;
    if (exercise === null || exerciseId === undefined) return;
    if (attempt('trocar exercício', () => replaceWorkoutExercise(db, exercise.id, exerciseId))) {
      notifyWorkoutsChanged();
    }
  });

  // When the set screen and the edit screen last swapped places, either way. The second tap of a
  // double tap lands on whatever the other screen has under the finger (a key of the pad, the
  // "‹" that sits where "Resumo do treino" is), so for a moment after a swap touches are ignored.
  const scrollRef = useRef<ScrollViewInstance>(null);
  // The muscle tag beside the group tag, cut: a tap shows it whole (rule of 223, audit B8).
  const muscleTag = useCutFullText({
    kind: 'exercise',
    name: exercise?.exerciseName ?? '',
    group: exercise?.groupName ?? '',
  });
  // The set card tightens its gaps when the screen does not fit it (mockup 248 · opção 1): only a
  // set with a technique line or parts strip, or the short pause; decided again for each set.
  const [scrollHeight, setScrollHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [tightState, setTightState] = useState<{ key: string; tight: boolean } | null>(null);
  const tightKey = `${exercise?.id ?? ''}-${logSet.selectedSetId ?? logSet.ordinal}`;
  const canTighten = logSet.technique !== null || logSet.pause !== null;
  const wasTight = tightState?.key === tightKey && tightState.tight;
  const shouldTight = canTighten && needsTight(contentHeight, scrollHeight, wasTight);
  // Adjusted while rendering, so the gaps never draw one frame wrong.
  if (tightState?.key !== tightKey || tightState.tight !== shouldTight)
    setTightState({ key: tightKey, tight: shouldTight });
  const tight = canTighten && tightState?.key === tightKey && tightState.tight;
  // The exercise whose "Atualizar as … da ficha" button was already brought into view.
  const revealed = useRef<string | null>(null);
  const switchedAt = useRef(-Infinity);
  const justSwitched = () => footClock.now() - switchedAt.current < ACTION_CHANGE_GUARD_MS;
  const switchScreens = (next: Pad | null) => {
    switchedAt.current = footClock.now();
    setPad(next);
  };

  const padOpen = pad !== null;
  useFocusEffect(
    useCallback(() => {
      if (!padOpen) return undefined;
      // The hardware back button leaves the edit screen without writing the number.
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        switchScreens(null);
        return true;
      });
      return () => subscription.remove();
    }, [padOpen]),
  );

  // Not found (the workout, or an exercise at that position): there is nothing to record. One
  // that was there and is gone was discarded by ending the workout, which already closes the
  // screens: going back as well would be a second move.
  const seen = useRef(false);
  useEffect(() => {
    if (!missing) seen.current = true;
    else if (!seen.current) router.back();
    // `router` may be a new object on every render; only the exercise being missing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (exercise === null || workout === null) {
    return <Screen>{null}</Screen>;
  }

  const writeField = (field: PadMode, value: number) => {
    if (field === 'load') logSet.setLoad(value);
    else if (field === 'reps') logSet.setReps(value);
    else logSet.setSeconds(value);
  };
  // What a field holds on the card now.
  const valueOf = (field: PadMode) =>
    field === 'load'
      ? logSet.loadGrams
      : field === 'reps'
        ? logSet.reps
        : field === 'seconds'
          ? logSet.seconds
          : null;
  // Tapping a number of the card opens the edit screen for it; nothing reaches the card until OK.
  const openPad = (field: PadMode) => {
    if (justSwitched()) return;
    // A time not marked yet opens on the time of the last time, else the planned one.
    const value = field === 'seconds' ? (logSet.seconds ?? logSet.prefillSeconds) : valueOf(field);
    switchScreens({ field, text: value === null ? '' : padText(field, value), fresh: true });
  };
  const pressPadKey = (key: PadKey) => {
    if (justSwitched()) return;
    setPad((open) =>
      open
        ? { ...open, text: pressKey(open.text, key, open.field, open.fresh), fresh: false }
        : open,
    );
  };
  // The repetitions of a part after the first may be 0, which ends the set there (mockup 243).
  const padMinReps =
    pad !== null &&
    !pad.extra &&
    pad.field === 'reps' &&
    logSet.parts !== null &&
    logSet.parts.index > 0
      ? 0
      : 1;
  const padValue = pad ? parsePadValue(pad.text, pad.field, 1, padMinReps) : null;
  const padHint =
    padMinReps === 0 && padValue === 0 && logSet.mode === 'record' && !logSet.parts?.last
      ? '0 encerra a série nesta parte'
      : null;
  const confirmPad = () => {
    if (!pad || padValue === null || justSwitched()) return;
    if (pad.extra) logSet.setExtraAmount(pad.extra, padValue);
    else writeField(pad.field, padValue);
    switchScreens(null);
  };
  // An extra of the strip opens the edit screen in repetitions, or seconds for the isometric hold.
  const openExtraPad = (kind: ExtraKind) => {
    if (justSwitched()) return;
    const extra = logSet.technique?.extras.find((item) => item.kind === kind);
    // The isometric hold is typed in whole seconds (mockup 253 · opção 1).
    const field: PadMode = kind === 'isometric' ? 'hold' : 'reps';
    const value = extra?.amount ?? extra?.plannedAmount ?? null;
    switchScreens({
      field,
      text: value === null ? '' : padText(field, value),
      fresh: true,
      extra: kind,
    });
  };
  // The step buttons of the edit screen act on the number being typed, and the next digit then
  // starts over; nothing is written to the field until OK.
  const stepPad = (value: number) => {
    if (justSwitched()) return;
    setPad((open) => (open ? { ...open, text: padText(open.field, value), fresh: true } : open));
  };
  // The held plate, while its set is still one that can be removed.
  const armedItem = armed
    ? logSet.items.find((item) => item.key === armed.key && item.removable)
    : undefined;
  // The hold arms the plate at once; where it is arrives a moment later, and only counts if the
  // same plate is still the one held.
  const holdPlate = (key: string, anchor: PlateAnchor | null) =>
    setArmed((held) => (anchor === null || held?.key === key ? { key, anchor } : held));
  const removeArmed = () => {
    if (armedItem) logSet.removeSet(armedItem.key);
    setArmed(null);
  };
  // The inputs of the foot come from the same workout, here and nowhere else: whether the
  // exercise is complete (the card of a done exercise) and where "Próximo exercício" leads (a
  // not skipped exercise with a set to do, going round the list). With the exercise complete and
  // nowhere to go, the foot ends the workout, or goes back if it had ended already.
  const footTarget = nextPendingPosition(workout.exercises, position);
  // The group of this exercise, around the set on the card (mockup 231); null outside a group.
  const currentKey = logSet.items.find((item) => item.current)?.key ?? null;
  const currentSetId =
    currentKey !== null && exercise.sets.some((set) => set.id === currentKey) ? currentKey : null;
  const group = groupOnScreen(workout.exercises, position, currentSetId);
  const action = footAction({
    padOpen: pad !== null,
    ended,
    exerciseComplete: logSet.exerciseComplete,
    timedStep: logSet.timedStep,
    mode: logSet.mode,
    nextTarget: footTarget,
    part: logSet.parts
      ? {
          ordinal: logSet.parts.index + 1,
          last: logSet.parts.last,
          missing: missingPartNumber(logSet),
          endsHere: partsEndedHere(logSet),
        }
      : null,
    pausing: logSet.pause !== null,
  });
  // "Próximo" on an exercise with no work set done asks before it leaves, the way the menu's
  // "Pular exercício" does. An ended workout has no skipping, so it never asks.
  const exerciseDone = isExerciseDone(exercise);
  const asksBeforeNext = !ended && !exerciseDone;
  // An exercise that has work sets is judged by them; one with none, by any set.
  const nothingDoneLine = exercise.sets.some((set) => set.kind === 'work')
    ? 'Nenhuma série de trabalho foi feita neste exercício.'
    : 'Nenhuma série foi feita neste exercício.';

  // "Resumo do treino" sits where the back button of the edit screen is: not right after a swap.
  const goBack = () => {
    if (!justSwitched()) router.back();
  };
  // Another exercise takes the place of this screen, so the way back stays the summary.
  const goTo = (target: number) => router.replace(`/workout/${workoutId}/exercise/${target}`);
  const pressFoot = () => {
    switch (action.type) {
      case 'conclude':
      case 'concludePart':
      case 'endSet': {
        // Inside a group, a set done takes the screen to the next exercise of the round by itself.
        const target = group?.nextPosition ?? null;
        if (logSet.confirm() === 'completed' && target !== null) goTo(target);
        break;
      }
      case 'saveCorrection':
        logSet.confirm();
        break;
      case 'typePart':
        openPad(action.field);
        break;
      case 'skipPause':
        logSet.skipPause();
        break;
      case 'startStopwatch':
        logSet.startStopwatch();
        break;
      case 'stopStopwatch':
        logSet.stopStopwatch();
        break;
      // Every set of this exercise is done, so there is nothing to ask before leaving it.
      case 'nextExercise':
        goTo(action.position);
        break;
      case 'finish':
        setEndAsked(true);
        break;
      case 'back':
        router.back();
        break;
      case 'pad':
        break;
    }
  };
  const skip = () => {
    // A double tap: the second one would skip the next exercise, which opens right under it.
    if (writeCooldownActive()) return;
    if (!attempt('pular exercício', () => setExerciseSkipped(db, exercise.id, true))) return;
    startWriteCooldown();
    notifyWorkoutsChanged();
    const target = positionAfterSkip(workout.exercises, position);
    if (target === null) router.back();
    else goTo(target);
  };
  // The exercises the menu walks to: the closest ones that were not skipped, as the arrows did.
  const previousTarget = previousPosition(workout.exercises, position);
  const nextTarget = nextPosition(workout.exercises, position);
  const menuItems = exerciseMenuOptions({
    ended,
    canCompare: logSet.canToggleLast,
    comparing: logSet.showLast,
    settingsLine: settingsSummary(machine.shown, workout.placeId !== null),
    previousName:
      previousTarget === null ? null : (workout.exercises[previousTarget]?.exerciseName ?? null),
    nextName: nextTarget === null ? null : (workout.exercises[nextTarget]?.exerciseName ?? null),
    techniqueAllowed: logSet.techniqueAllowed,
  });
  const chooseMenuItem = (item: ExerciseMenuAction) => {
    // The switch changes at once and the sheet stays open to show it.
    if (item === 'compare') {
      logSet.toggleLast();
      return;
    }
    setMenuOpen(false);
    if (item === 'technique') {
      setTechniqueTab('parts');
      return;
    }
    if (item === 'settings') {
      setSettingsOpen(true);
      return;
    }
    if (item === 'skip') {
      setSkipAsked(true);
      return;
    }
    // "Exercício anterior" never asks. "Próximo exercício" asks before leaving an exercise that is
    // not done, the question of "Pular exercício", which then goes on to the next one.
    if (item === 'previous') {
      if (previousTarget !== null) goTo(previousTarget);
      return;
    }
    if (item === 'next') {
      if (nextTarget === null) return;
      if (asksBeforeNext) setSkipAsked(true);
      else goTo(nextTarget);
      return;
    }
    // An exercise with a set done cannot be swapped: say so at once, with no picker to choose from
    // for nothing. (The repository refuses it too, for a set done while the picker was open.)
    if (exercise.sets.some(isDone)) {
      toast.warn({ message: SWAP_REFUSED_MESSAGE });
      return;
    }
    swapPicker.open({
      mode: 'single',
      exclude: workout.exercises.map((item) => item.exerciseId),
    });
  };
  const revealSaveSets = (exerciseId: string, item: unknown) => {
    if (item === null || revealed.current === exerciseId) return;
    revealed.current = exerciseId;
    scrollRef.current?.scrollToEnd({ animated: true });
  };
  // The sheets and the two questions of this screen draw their bottom button over the foot.
  const overFoot =
    menuOpen ||
    settingsOpen ||
    measureOpen ||
    loadTypeOpen ||
    pauseOpen ||
    techniqueTab !== null ||
    addOpen ||
    roundOpen ||
    skipAsked ||
    warmupAsked ||
    endAsked ||
    saveSets.sheetOpen;
  const hasSettings = machine.shown.settings.length > 0;
  const confirmSkip = () => {
    setSkipAsked(false);
    skip();
  };

  // A done set open to be corrected shows the X on its plate (mockup 242 · Tela 2), unless it is the
  // only set of the exercise; a held plate shows the X of the hold instead.
  const removeKey =
    !logSet.exerciseComplete && logSet.mode === 'correct' && logSet.canRemove && !armed
      ? (logSet.selectedSetId ?? undefined)
      : undefined;

  return (
    <Screen>
      {pad && workout.pausedAt === null ? null : ended ? (
        <TopBar title={workoutShortTitle(workout)} onBack={goBack} />
      ) : (
        <WorkoutTopBar
          workout={workout}
          left={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Resumo do treino"
              hitSlop={slopTo48(44)}
              onPress={goBack}
              style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
            >
              <Icon name="back" size={17} />
              <AppText variant="label">Resumo</AppText>
            </Pressable>
          }
        />
      )}

      <PausedDim paused={workout.pausedAt !== null}>
        {pad ? (
          <ValueEditScreen
            field={pad.field}
            text={pad.text}
            value={padValue ?? valueOf(pad.field)}
            stepGrams={stepGrams}
            canConfirm={padValue !== null}
            context={{
              title: pad.extra
                ? `${EXTRAS[pad.extra].name} · ${logSet.ordinal}ª série`
                : logSet.parts !== null
                  ? // The part on the card, too (mockup 256 · Tela 2).
                    `${WORDS[pad.field].title} · ${logSet.ordinal}ª série · ${ordinalPart(logSet.parts.index)}`
                  : `${WORDS[pad.field].title} · ${logSet.ordinal}ª série`,
              subtitle: exercise.exerciseName,
            }}
            loadType={logSet.loadType}
            diff={pad.extra || pad.field === 'hold' ? null : logSet.diffWith(pad.field, padValue)}
            minReps={padMinReps}
            hint={padHint}
            onStep={stepPad}
            onKey={pressPadKey}
            onConfirm={confirmPad}
            onBack={() => {
              if (!justSwitched()) switchScreens(null);
            }}
          />
        ) : (
          <ScrollView
            ref={scrollRef}
            testID="log-set-scroll"
            onLayout={(event) => setScrollHeight(event.nativeEvent.layout.height)}
            onContentSizeChange={(_, height) => setContentHeight(height)}
            style={styles.fill}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <>
              <View testID="exercise-name-row" style={styles.nameRow}>
                {/* Cut, a tap on the name shows it whole (mockup 223). */}
                <TapText
                  testID="log-set-exercise-name"
                  fullText={{
                    kind: 'exercise',
                    name: exercise.exerciseName,
                    group: exercise.groupName,
                  }}
                  variant="title"
                  numberOfLines={2}
                  style={styles.exerciseName}
                  boxStyle={styles.fill}
                >
                  {exercise.exerciseName}
                </TapText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Menu do exercício"
                  accessibilityValue={hasSettings ? { text: 'com ajustes do aparelho' } : undefined}
                  hitSlop={slopTo48(44)}
                  onPress={() => {
                    if (!justSwitched()) setMenuOpen(true);
                  }}
                  style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}
                >
                  <Icon
                    name="more-horizontal"
                    size={20}
                    color={colors.text}
                    testID="exercise-menu-icon"
                  />
                  {hasSettings ? <View testID="exercise-menu-dot" style={styles.menuDot} /> : null}
                </Pressable>
              </View>
              {group ? (
                <View testID="exercise-subline" style={[styles.subline, styles.sublineGroup]}>
                  {/* Cut, a tap shows the whole tag (rule of 223, audit B8); 48 dp to touch. */}
                  <ReadWhole open={muscleTag.open} style={styles.muscleTag} hitSlop={TAG_SLOP}>
                    <Tag
                      label={exercise.groupName}
                      testID="log-set-muscle-tag"
                      onCutChange={muscleTag.onCutChange}
                    />
                  </ReadWhole>
                  <GroupTag
                    label={group.tag}
                    onPress={() => {
                      if (!justSwitched()) setRoundOpen(true);
                    }}
                  />
                  {/* Shortened beside the group tag, and left out when it does not fit. */}
                  <ShowIfFits>
                    <SetCountText sets={exercise.sets} variant="label" short />
                  </ShowIfFits>
                </View>
              ) : (
                <View testID="exercise-subline" style={styles.subline}>
                  <Tag label={exercise.groupName} />
                  <SetCountText sets={exercise.sets} variant="label" />
                </View>
              )}
              <View testID="log-set-bar" style={[styles.bar, tight && styles.barTight]}>
                <PlateBar
                  items={logSet.items}
                  size="large"
                  cards
                  lastLabel={logSet.lastLabel}
                  todayLabel={logSet.todayLabel}
                  onPressItem={(key) => {
                    if (!justSwitched()) logSet.pressItem(key);
                  }}
                  armedKey={armedItem?.key}
                  onLongPressItem={(key, anchor) => {
                    if (!justSwitched()) holdPlate(key, anchor);
                  }}
                  onRemoveItem={logSet.removeSet}
                  removeKey={removeKey}
                  onPressRemove={(key) => {
                    if (!justSwitched()) logSet.removeSet(key);
                  }}
                />
              </View>
            </>

            <View testID="set-card-container" style={styles.card}>
              {logSet.exerciseComplete ? (
                <>
                  <ExerciseDoneCard sets={exercise.sets} onAddSet={logSet.addSet} />
                  {/* The button appears below the fold when the exercise ends: the screen
                      scrolls to it once, so its second line is not left behind the foot
                      (mockup 220). */}
                  <View
                    testID="save-sets-reveal"
                    onLayout={() => revealSaveSets(exercise.id, saveSets.itemFor(exercise.id))}
                  >
                    <SaveSetsButton
                      item={saveSets.itemFor(exercise.id)}
                      saved={saveSets.savedFor(exercise.id)}
                      onPress={() => {
                        if (!justSwitched()) saveSets.open(exercise.id);
                      }}
                    />
                  </View>
                </>
              ) : (
                <SetCard
                  logSet={logSet}
                  tight={tight}
                  onPressValue={openPad}
                  onPressMeasure={() => {
                    if (!justSwitched()) setMeasureOpen(true);
                  }}
                  onPressLoadType={() => {
                    if (!justSwitched()) setLoadTypeOpen(true);
                  }}
                  onPressPause={() => {
                    if (!justSwitched()) setPauseOpen(true);
                  }}
                  onPressTechnique={() => {
                    if (!justSwitched()) setTechniqueTab('parts');
                  }}
                  onPressWays={() => {
                    if (!justSwitched()) setTechniqueTab('ways');
                  }}
                  onChangeKind={(kind) => {
                    // A set with done parts asks before it becomes a warm-up (mockup 252).
                    if (
                      kind === 'warmup' &&
                      logSet.mode === 'record' &&
                      warmupQuestion(logSet.technique) !== null
                    )
                      setWarmupAsked(true);
                    else logSet.setKind(kind);
                  }}
                  onPressExtra={openExtraPad}
                  onPressAddPart={() => {
                    if (!justSwitched()) setAddOpen(true);
                  }}
                />
              )}
            </View>
          </ScrollView>
        )}
      </PausedDim>

      {workout.pausedAt !== null ? (
        <ResumeWorkoutFoot workout={workout} />
      ) : (
        <LogSetFoot
          action={action}
          color={kindColor(logSet.kind, colors)}
          enabled={
            action.type === 'conclude' ||
            action.type === 'concludePart' ||
            action.type === 'endSet' ||
            action.type === 'saveCorrection'
              ? logSet.canConfirm
              : true
          }
          nextName={
            action.type === 'nextExercise'
              ? workout.exercises[action.position]?.exerciseName
              : undefined
          }
          secondLine={group?.footLine}
          covered={overFoot}
          onPress={pressFoot}
        />
      )}

      {armed && armedItem ? (
        <RemoveSetOverlay
          anchor={armed.anchor}
          label={armedItem.label ?? 'série'}
          onRemove={removeArmed}
          onCancel={() => setArmed(null)}
        />
      ) : null}

      {group ? (
        <RoundSheet
          visible={roundOpen}
          title={group.title}
          rows={group.rows}
          onPressRow={(index) => {
            setRoundOpen(false);
            const target = group.positions[index];
            if (target !== undefined && target !== position) goTo(target);
          }}
          onSeparate={() => {
            setRoundOpen(false);
            if (attempt('separar o grupo', () => separateGroupToday(db, workoutId, group.key))) {
              notifyWorkoutsChanged();
            }
          }}
          onClose={() => setRoundOpen(false)}
        />
      ) : null}

      <TechniqueSheet
        visible={techniqueTab !== null}
        technique={logSet.technique}
        numbers={logSet.techniqueNumbers}
        title={`Técnica da ${logSet.ordinal}ª série`}
        subtitle={`${exercise.exerciseName} · trabalho`}
        pauseDefaults={pauseDefaults}
        initialTab={techniqueTab ?? 'parts'}
        onChange={logSet.setTechnique}
        onClose={() => setTechniqueTab(null)}
      />

      <OptionSheet
        visible={addOpen}
        title="Acrescentar"
        options={[
          { value: 'part', label: 'Parte', icon: 'plus' },
          { value: 'extra', label: 'Extra', icon: 'plus' },
        ]}
        onSelect={(choice) => {
          setAddOpen(false);
          // A set with only extras has no parts to add to: "Parte" opens the sheet on its parts.
          if (choice === 'part' && logSet.parts) logSet.addPart();
          else setTechniqueTab(choice === 'part' ? 'parts' : 'extras');
        }}
        onClose={() => setAddOpen(false)}
      />

      <PauseSecondsSheet
        visible={pauseOpen}
        title="Pausa curta"
        subtitle="Só nesta série, hoje."
        rows={[{ key: 'set', label: 'Entre as partes', seconds: logSet.pauseSeconds }]}
        onChange={(_key, seconds) => logSet.setPauseSeconds(seconds)}
        onClose={() => setPauseOpen(false)}
      />

      <OptionSheet
        visible={measureOpen}
        title="Como medir esta série"
        options={MEASURE_OPTIONS}
        value={logSet.measure}
        onSelect={(measure) => {
          setMeasureOpen(false);
          logSet.setMeasure(measure);
        }}
        onClose={() => setMeasureOpen(false)}
      />

      <OptionSheet
        visible={loadTypeOpen}
        title="Tipo de carga"
        subtitle="Como você anota o peso deste exercício."
        options={LOAD_TYPE_OPTIONS}
        value={logSet.loadType}
        onSelect={(next) => {
          setLoadTypeOpen(false);
          logSet.setLoadType(next);
        }}
        onClose={() => setLoadTypeOpen(false)}
      />

      <OptionSheet
        visible={menuOpen}
        title={exercise.exerciseName}
        subtitle={workout.placeName ?? undefined}
        options={menuItems}
        closeLabel="Fechar"
        onSelect={chooseMenuItem}
        onClose={() => setMenuOpen(false)}
      />

      {saveSets.sheet}

      <MachineSettingsSheet
        visible={settingsOpen}
        exerciseName={exercise.exerciseName}
        placeName={workout.placeName}
        shown={machine.shown}
        onSave={machine.save}
        onClose={() => setSettingsOpen(false)}
      />

      {ended ? null : (
        <>
          <ConfirmDialog
            visible={warmupAsked}
            title="Trocar para aquecimento?"
            message={warmupQuestion(logSet.technique) ?? undefined}
            confirmLabel="Trocar"
            cancelLabel="Cancelar"
            onConfirm={() => {
              setWarmupAsked(false);
              logSet.setKind('warmup');
            }}
            onCancel={() => setWarmupAsked(false)}
          />
          <ConfirmDialog
            visible={skipAsked}
            title={`Pular ${exercise.exerciseName}?`}
            confirmLabel="Pular"
            cancelLabel="Cancelar"
            message={exerciseDone ? undefined : nothingDoneLine}
            onConfirm={confirmSkip}
            onCancel={() => setSkipAsked(false)}
          />
          <EndWorkoutDialog
            workout={workout}
            visible={endAsked}
            onClose={() => setEndAsked(false)}
          />
        </>
      )}
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // Mockup 43, option B: a little smaller than the title of the other screens.
    exerciseName: { fontSize: 30, lineHeight: 34 },
    fill: { flex: 1 },
    // The room between the end of the card and the foot; taller content scrolls under the foot.
    scrollContent: { paddingBottom: spacing.lg },
    summary: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    pressed: { backgroundColor: colors.surface2 },
    // The name and its menu button (mockup 71): the button is 44 high, the name has two lines to grow into.
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.sm,
      minHeight: 44,
    },
    // The group tag, then the count of sets; they wrap onto a second line when they do not fit.
    // 10 dp from the name (mockup 185 · option 2).
    subline: {
      marginTop: 10,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: 10,
      rowGap: 4,
    },
    // Inside a group the row never wraps (mockup 231): the count goes instead.
    sublineGroup: { flexWrap: 'nowrap', columnGap: 8 },
    muscleTag: { flexShrink: 1, minWidth: 0 },
    menuButton: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line2,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuDot: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    // 10 dp more above the dumbbells than before, in both cases (mockup 185 · option 2).
    // 28 dp between the bar and the card; 12 when the card does not fit (mockup 248 · opção 1).
    bar: { marginTop: 18, marginBottom: BAR_GAP.loose - BAR_GAP.tight },
    barTight: { marginBottom: 0 },
    card: { marginTop: BAR_GAP.tight },
  });

/**
 * The number a part still to do has nothing to show for, the load first (mockup 240 · Tela 2): no
 * part done today, last time or plan gives it. Null when both are there, or when correcting.
 */
/**
 * 0 repetitions on a part before the last, while recording: the ordinals of the parts after it,
 * which concluding leaves out (mockup 243); empty otherwise.
 */
function partsEndedHere(logSet: {
  mode: 'record' | 'correct';
  reps: number | null;
  parts: { index: number; last: boolean; chips: readonly unknown[] } | null;
}): number[] {
  const parts = logSet.parts;
  if (logSet.mode !== 'record' || parts === null || parts.index === 0 || parts.last) return [];
  if (logSet.reps !== 0) return [];
  return Array.from(
    { length: parts.chips.length - parts.index - 1 },
    (_, i) => parts.index + i + 2,
  );
}

function missingPartNumber(logSet: {
  mode: 'record' | 'correct';
  loadGrams: number | null;
  reps: number | null;
}): 'load' | 'reps' | null {
  if (logSet.mode !== 'record') return null;
  if (logSet.loadGrams === null) return 'load';
  if (logSet.reps === null) return 'reps';
  return null;
}
