import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { setWorkoutTimes } from '@/db/repositories/pastWorkouts';
import {
  placeRoutineOffer,
  saveWorkoutListAtPlace,
  type PlaceRoutineOffer,
} from '@/db/repositories/placeRoutines';
import {
  markWorkoutCompleted,
  reopenWorkout,
  deleteWorkout,
} from '@/db/repositories/workoutLifecycle';
import { getActiveWorkout } from '@/db/repositories/workouts';
import { formatDayMonth, formatTimeRange, weekdayName } from '@/domain/dates';
import { NOTHING_DONE_TEXT, splitDone } from '@/domain/workouts/doneOnly';
import { formatMinutes } from '@/domain/workouts/estimate';
import { workoutTitleParts } from '@/domain/workouts/titles';
import type { Workout } from '@/domain/workouts/types';
import type { Db } from '@/db/types';
import { placeLabel } from '@/domain/places';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { PlaceRoutineOfferSheet } from '@/features/places/PlaceRoutineOfferSheet';
import { WorkoutPlaceField } from '@/features/places/WorkoutPlaceField';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { OptionSheet, type Option } from '@/ui/OptionSheet';
import { RoutineTitle } from '@/ui/RoutineTitle';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { positionInProgress } from './exerciseOrder';
import { NotDoneCard } from './NotDoneCard';
import { useFootGuard } from './useFootGuard';
import { notifyWorkoutsChanged, useReloadOnWorkoutsChanged } from './useWorkout';
import { WatchRow } from './WatchRow';
import { SAVE_SETS_TEXT } from '@/domain/routines/saveSets';
import { useSaveSets } from './saveSets/useSaveSets';
import { WorkoutExerciseBlock } from './WorkoutExerciseBlock';
import { GroupedBlocks } from '@/features/groups/GroupedBlocks';
import { WorkoutTimesSheet } from './WorkoutTimesSheet';
import { TopBarIconButton } from './WorkoutTopBar';

const SCREEN = 'Treino encerrado';
const SECOND_MS = 1000;

type DetailMenuAction = 'times' | 'place' | 'delete';

const MENU_OPTIONS: Option<DetailMenuAction>[] = [
  { value: 'times', label: 'Ajustar horário', icon: 'clock' },
  { value: 'place', label: 'Trocar local', icon: 'map-pin' },
  { value: 'delete', label: 'Excluir treino', icon: 'trash', danger: true },
];

/** Whether a workout is in progress, or the error of finding out. */
function readActive(db: Db): { active: boolean; error: unknown } {
  try {
    return { active: getActiveWorkout(db) !== null, error: null };
  } catch (error) {
    return { active: false, error };
  }
}

type PlaceOfferRead = { offer: PlaceRoutineOffer | null; error: unknown };

/** The offer to save the workout's list for its place; nothing when not asked for or when the read fails. */
function readPlaceOffer(db: Db, workoutId: string, asked: boolean): PlaceOfferRead {
  if (!asked) return { offer: null, error: null };
  try {
    return { offer: placeRoutineOffer(db, workoutId), error: null };
  } catch (error) {
    return { offer: null, error };
  }
}

/**
 * A workout that ended, completed or not (mockups 82 and 83 Option 1): top-right ••• menu
 * holds Ajustar horário, Trocar local and Excluir treino; summary card shows status pill,
 * Local, Dia/Horário/Duração recessed blocks and "Ver análise deste treino ›" in the footer;
 * below sit the expandable exercise cards and NotDoneCard.
 */
export default function WorkoutDetailScreen({
  workout,
  offerPlaceRoutine = false,
}: {
  workout: Workout;
  /** The workout was ended just now from a screen: offer to save its list for its place. Absent: false. */
  offerPlaceRoutine?: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editingTimes, setEditingTimes] = useState(false);
  const [pickingPlace, setPickingPlace] = useState(false);
  // Place/times sheets closing over the ways out and exercises guard against accidental double taps.
  const guarded = useFootGuard('detail', pickingPlace || editingTimes, {
    atMount: false,
  });
  const leaving = useRef(false);
  const savingTimes = useRef(false);

  // Read once, on mount: answered, the offer does not come back while the screen is open.
  const [placeOffer, setPlaceOffer] = useState(() =>
    readPlaceOffer(db, workout.id, offerPlaceRoutine),
  );
  useEffect(() => {
    if (placeOffer.error !== null) {
      reportError(placeOffer.error, { screen: SCREEN, action: 'ler a ficha do local' });
    }
  }, [placeOffer.error]);
  const closePlaceOffer = () => setPlaceOffer({ offer: null, error: null });
  const savePlaceOffer = () => {
    const offer = placeOffer.offer;
    if (offer === null) return;
    if (!attempt('salvar a ficha do local', () => saveWorkoutListAtPlace(db, workout.id))) return;
    closePlaceOffer();
    toast.show({ message: `Ficha salva para ${offer.placeName}` });
  };

  const completed = workout.status === 'completed';
  const { exercises } = workout;
  const { done, notDone } = splitDone(exercises);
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
    if (leaving.current) return;
    leaving.current = true;
    if (!attempt('excluir treino', () => deleteWorkout(db, workout.id))) {
      leaving.current = false;
      return;
    }
    toast.show({ message: 'Treino excluído' });
    router.back();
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

  const chooseMenu = (action: DetailMenuAction) => {
    setMenuOpen(false);
    if (action === 'times') openTimes();
    else if (action === 'place') setPickingPlace(true);
    else setConfirmingDelete(true);
  };

  const times = workout.timesKnown
    ? formatTimeRange(workout.startedAt, workout.endedAt)
    : 'não informado';
  const showDuration = (completed || workout.pastEntry) && workout.timesKnown;
  // "sex, 04/12": the day of the strip and of the ••• sheet.
  const shortDay = `${weekdayName(new Date(workout.startedAt)).slice(0, 3)}, ${formatDayMonth(workout.startedAt)}`;

  return (
    <Screen>
      <TopBar
        title={completed ? 'Treino concluído' : 'Treino não concluído'}
        onBack={() => router.back()}
        right={
          <TopBarIconButton
            icon="more-horizontal"
            label="Mais opções"
            onPress={() => {
              if (!guarded()) setMenuOpen(true);
            }}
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
        <View style={styles.panel}>
          <View style={styles.panelBody}>
            <View style={styles.titleRow}>
              <TapRoutineTitle
                testID="detail-routine-title"
                parts={workoutTitleParts(workout)}
                numberOfLines={3}
                boxStyle={styles.title}
              />
              {completed ? (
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

            <WorkoutPlaceField
              workout={workout}
              screen={SCREEN}
              open={pickingPlace}
              onOpenChange={setPickingPlace}
              guarded={guarded}
            />

            {/* Day, times and duration in one divided strip, with no labels (mockup 145 · Option 3). */}
            <View style={styles.strip}>
              <View testID="workout-day" style={[styles.segment, styles.daySegment]}>
                <Icon name="calendar" size={14} color={colors.accent} />
                <AppText variant="number" numberOfLines={1} style={styles.segmentText}>
                  {shortDay}
                </AppText>
              </View>
              <View style={styles.stripDivider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Horário: ${times}`}
                onPress={openTimes}
                style={({ pressed }) => [
                  styles.segment,
                  styles.timeSegment,
                  pressed && styles.segmentPressed,
                ]}
              >
                <Icon name="play" size={14} color={colors.warmup} />
                <AppText variant="number" numberOfLines={1} style={styles.segmentText}>
                  {times}
                </AppText>
              </Pressable>
              {showDuration ? (
                <>
                  <View style={styles.stripDivider} />
                  <View testID="workout-duration" style={[styles.segment, styles.durationSegment]}>
                    <Icon name="clock" size={14} color={colors.accent} />
                    <AppText variant="number" numberOfLines={1} style={styles.segmentText}>
                      {formatMinutes(workout.elapsedMs / SECOND_MS)}
                    </AppText>
                  </View>
                </>
              ) : null}
            </View>

            {/* The watch's numbers, or the wait for them (mockups 263 Tela 4, 268 Tela 5). */}
            <WatchRow workout={workout} />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver análise deste treino"
            onPress={() => {
              if (!guarded()) router.push(`/analysis/workout/${workout.id}`);
            }}
            style={({ pressed }) => [styles.analysisFoot, pressed && styles.analysisFootPressed]}
          >
            <View style={styles.analysisLeft}>
              <Icon name="chart" size={16} color={colors.accent} />
              <AppText variant="label" color={colors.accent} style={styles.analysisLabel}>
                Ver análise deste treino
              </AppText>
            </View>
            <Icon name="chevron-right" size={16} color={colors.accent} />
          </Pressable>
        </View>

        {done.length === 0 ? (
          <AppText variant="label" color={colors.textMuted} style={styles.nothingDone}>
            {NOTHING_DONE_TEXT}
          </AppText>
        ) : (
          <>
            {/* The label of the list, with the hint that a done exercise can be corrected (mockup 148, D9). */}
            <View style={styles.listHead}>
              <AppText variant="label" color={colors.textMuted} style={styles.listLabel}>
                {`EXERCÍCIOS FEITOS (${done.length})`}
              </AppText>
              <AppText variant="caption" color={colors.textMuted}>
                Toque para corrigir
              </AppText>
            </View>
            <GroupedBlocks
              live={false}
              entries={done}
              render={({ exercise, position }, inner) => (
                <WorkoutExerciseBlock
                  key={exercise.id}
                  exercise={exercise}
                  inner={inner}
                  highlighted={false}
                  undoableSkip={false}
                  onPress={() => openExercise(position)}
                  saveSets={saveSetsFoot(exercise.id)}
                />
              )}
            />
          </>
        )}
        <NotDoneCard items={notDone} onOpen={openExercise} />

        {completed ? null : (
          <View style={styles.ways}>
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
          </View>
        )}
      </ScrollView>

      <OptionSheet
        visible={menuOpen}
        // The same name and tag as the card behind the sheet (mockup 140, C2).
        title={
          <RoutineTitle
            testID="workout-menu-title"
            parts={workoutTitleParts(workout)}
            variant="heading"
            numberOfLines={2}
            tagWraps
          />
        }
        // The day and the place under the title (mockup 148, D9).
        subtitle={`${shortDay} · ${placeLabel(workout.placeName)}`}
        options={MENU_OPTIONS}
        closeLabel="Fechar"
        onSelect={chooseMenu}
        onClose={() => setMenuOpen(false)}
      />

      <WorkoutTimesSheet
        visible={editingTimes}
        date={workout.date}
        startedAt={workout.timesKnown ? workout.startedAt : null}
        endedAt={workout.timesKnown ? workout.endedAt : null}
        onSave={saveTimes}
        onClose={() => setEditingTimes(false)}
      />

      {placeOffer.offer !== null ? (
        <PlaceRoutineOfferSheet
          visible
          offer={placeOffer.offer}
          onSave={savePlaceOffer}
          onClose={closePlaceOffer}
        />
      ) : null}

      {saveSets.sheet}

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
    panel: {
      marginTop: spacing.sm,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    panelBody: { padding: spacing.md, gap: spacing.sm },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    title: { flex: 1 },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: radius.sm,
      marginTop: 4,
    },
    badgeText: { fontFamily: fontFamilies.semiBold },
    strip: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      overflow: 'hidden',
    },
    stripDivider: { width: 1, height: 22, backgroundColor: colors.line1 },
    segment: {
      // 48 dp, the smallest touch (validation point F: 46 dp pieces grow 2 dp).
      minHeight: 48,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 4,
    },
    daySegment: { flex: 1 },
    timeSegment: { flex: 1.45 },
    durationSegment: { flex: 0.9 },
    segmentPressed: { backgroundColor: colors.surface2 },
    segmentText: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
    analysisFoot: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    analysisFootPressed: { backgroundColor: colors.surface2 },
    analysisLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    analysisLabel: { fontFamily: fontFamilies.semiBold },
    nothingDone: { marginTop: spacing.md },
    listHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
    },
    listLabel: { fontSize: 12, lineHeight: 17, letterSpacing: 0.6 },
    ways: { marginTop: spacing.lg, gap: spacing.sm },
  });
