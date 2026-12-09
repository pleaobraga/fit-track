import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
// The scroll view of gesture handler: the list this row sits in is a gesture-handler one, and a
// core scroll view in its header does not get the sideways drags.
import { ScrollView } from 'react-native-gesture-handler';
import ReorderableList, { type ReorderableListReorderEvent } from 'react-native-reorderable-list';

import { useDb } from '@/db/DbProvider';
import {
  DraggableGroupFrame,
  listRowsOf,
  rowMove,
  useGroupSheets,
} from '@/features/groups/groupRows';
import { createPastWorkout } from '@/db/repositories/pastWorkouts';
import { startWorkout } from '@/db/repositories/workouts';
import { todayIsoDate } from '@/domain/dates';
import { NO_PLACE_LABEL, placeLabel } from '@/domain/places';
import { formatDayTitle } from '@/domain/planning/calendar';
import { formatEstimate } from '@/domain/workouts/estimate';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { PlacePicker } from '@/features/places/PlacePicker';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { CutText } from '@/ui/CutText';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { useRevealSelectedTab } from '@/ui/useRevealSelectedTab';
import { TopBar } from '@/ui/TopBar';
import { slopTo48 } from '@/ui/touch';

import { ReviewExerciseRow } from './ReviewExerciseRow';
import { RoutineSwitchSheet } from './RoutineSwitchSheet';
import { useFootGuard } from './useFootGuard';
import { toStartInput, useReviewDraft, type ReviewExercise } from './useReviewDraft';
import { notifyWorkoutsChanged } from './useWorkout';

const SCREEN = 'Conferir o treino';

function exerciseCount(count: number): string {
  return count === 1 ? '1 exercício' : `${count} exercícios`;
}

/**
 * Review before the workout starts: the routine and variation of the day, with the exercises
 * that can be swapped, dropped or added for today only. Nothing is written until "Iniciar
 * treino"; going back leaves no trace.
 *
 * With a `date` parameter (a day that passed) it is the launch mode: the same review, to create
 * the workout of that day afterwards, with no estimate, and "Lançar treino" opens the workout
 * created, from where its sets are filled.
 */
export default function ReviewWorkoutScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{
    routineId?: string | string[];
    date?: string | string[];
  }>();
  const routineId =
    (Array.isArray(params.routineId) ? params.routineId[0] : params.routineId) ?? '';
  const date = (Array.isArray(params.date) ? params.date[0] : params.date) || null;
  const launching = date !== null;
  const attempt = useAttempt(SCREEN);
  const toast = useToast();
  const draft = useReviewDraft(routineId, date);
  const { review } = draft;

  const [switching, setSwitching] = useState(false);
  const [choosingPlace, setChoosingPlace] = useState(false);
  // The row whose exercise the picker is going to replace.
  const swapping = useRef<string | null>(null);
  // Set at the first press and kept: the workout starts (or is launched) once, and the screen is
  // then replaced.
  const starting = useRef(false);
  // A sheet over the foot closing (the place, the routine): its "Cancelar" is drawn where the foot
  // is, and the second tap of a double tap on it lands on "Iniciar treino", or on a row's buttons or
  // on "Adicionar exercício" when the sheet reaches that far up. Nothing guards a screen
  // just opened: the button that opened it is on another screen.
  const footGuarded = useFootGuard('review', choosingPlace || switching, { atMount: false });
  // What is joined or separated here is today's only (mockup 232).
  const groupSheets = useGroupSheets(review?.list ?? [], (item) => item.exerciseName, draft);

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
    try {
      draft.add(ids);
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'adicionar exercícios' });
    }
  });

  // The routine could not be opened (the error was reported): there is nothing to review.
  const {
    scrollRef,
    onLayout: onScrollLayout,
    tabOnLayout,
  } = useRevealSelectedTab(review?.variationIndex ?? 0);
  const missing = review === null;
  useEffect(() => {
    if (missing) router.back();
    // `router` may be a new object on every render; only the routine failing to open matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (review === null) {
    return (
      <Screen>
        <TopBar title="Conferir o treino" onBack={() => router.back()} />
      </Screen>
    );
  }

  const listedIds = review.list.map((item) => item.exerciseId);
  // The rotation continues from the variation of the day: the one after it comes next.
  const upcomingIndex = (review.nextIndex + 1) % review.variationCount;

  const placeId = review.place?.id ?? null;

  const launch = (day: string) => {
    if (footGuarded() || starting.current) return;
    starting.current = true;
    let id = '';
    const created = attempt('lançar treino', () => {
      id = createPastWorkout(
        db,
        {
          ...toStartInput(review.routineId, review.variationIndex, review.list, placeId),
          date: day,
        },
        todayIsoDate(),
      ).id;
    });
    if (!created) {
      starting.current = false;
      return;
    }
    notifyWorkoutsChanged();
    router.replace(`/workout/${id}`);
    toast.show({ message: 'Treino lançado' });
  };

  const start = () => {
    if (footGuarded() || starting.current) return;
    starting.current = true;
    let id = '';
    const started = attempt('iniciar treino', () => {
      id = startWorkout(
        db,
        toStartInput(review.routineId, review.variationIndex, review.list, placeId),
      ).id;
    });
    if (!started) {
      starting.current = false;
      return;
    }
    // Outside the `attempt`: the workout exists now, so a failure here must not let it start again.
    notifyWorkoutsChanged();
    router.replace(`/workout/${id}`);
    router.push(`/workout/${id}/exercise/0`);
  };

  const rows = listRowsOf(review.list, (item) => item.key);
  const renderExercise = (item: ReviewExercise, inner: boolean) => (
    <ReviewExerciseRow
      key={item.key}
      exercise={item}
      inner={inner}
      launching={launching}
      onSwap={() => {
        if (footGuarded()) return;
        swapping.current = item.key;
        swapPicker.open({ mode: 'single', exclude: listedIds });
      }}
      onRemove={() => {
        if (footGuarded()) return;
        draft.remove(item.key);
      }}
    />
  );

  return (
    <Screen>
      <TopBar
        title={launching ? 'Lançar treino' : 'Conferir o treino'}
        onBack={() => router.back()}
      />
      <ReorderableList
        showsVerticalScrollIndicator={false}
        testID="review-exercise-list"
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        data={rows}
        keyExtractor={(row) => row.id}
        onReorder={({ from, to }: ReorderableListReorderEvent) => {
          const move = rowMove(rows, from, to);
          if (move === null) return;
          if ('group' in move) draft.moveGroup(move.group, move.toIndex);
          else draft.move(move.from, move.to);
        }}
        renderItem={({ item: row }) =>
          row.key === null ? (
            renderExercise(review.list[row.start]!, false)
          ) : (
            <DraggableGroupFrame
              kind={review.list[row.start]?.group?.kind ?? 'bi_set'}
              count={row.count}
              onPress={() => groupSheets.openGroup(row.key!)}
            >
              {review.list
                .slice(row.start, row.start + row.count)
                .map((item) => renderExercise(item, true))}
            </DraggableGroupFrame>
          )
        }
        ListHeaderComponent={
          <View>
            {launching ? (
              <View style={styles.date}>
                <Icon name="calendar" size={15} color={colors.textMuted} />
                <AppText variant="label" color={colors.textSecondary}>
                  {formatDayTitle(date)}
                </AppText>
              </View>
            ) : null}
            <View style={styles.panel}>
              <View style={styles.heading}>
                <View style={styles.name}>
                  <TapText
                    testID="review-routine-name"
                    fullText={{
                      kind: 'routine',
                      parts: { name: review.routineName, variation: null },
                    }}
                    variant="title"
                    numberOfLines={3}
                    style={styles.routineName}
                  >
                    {review.routineName}
                  </TapText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Trocar ficha"
                  onPress={() => setSwitching(true)}
                  hitSlop={4}
                  style={({ pressed }) => [styles.switch, pressed && styles.pressed]}
                >
                  <Icon name="swap" size={16} color={colors.accent} />
                  <AppText variant="label" style={styles.switchText}>
                    Trocar
                  </AppText>
                </Pressable>
              </View>

              {review.variationCount > 1 ? (
                <ScrollView
                  ref={scrollRef}
                  onLayout={onScrollLayout}
                  testID="review-tabs"
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.rail}
                  contentContainerStyle={styles.railContent}
                >
                  {review.variationLabels.map((label, index) => {
                    const on = index === review.variationIndex;
                    const hint = launching
                      ? null
                      : index === review.nextIndex
                        ? 'a da vez'
                        : index === upcomingIndex
                          ? 'próxima'
                          : null;
                    const color = on ? colors.accent : colors.textMuted;
                    const textStyle = on ? styles.optionTextOn : styles.optionText;
                    return (
                      <Pressable
                        key={index}
                        onLayout={tabOnLayout(index)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        // 42 dp in the rail's 3 dp padding: the touch reaches 48 dp (point F).
                        hitSlop={slopTo48(42)}
                        onPress={() => draft.selectVariation(index)}
                        style={[styles.option, on && styles.optionOn]}
                      >
                        <AppText variant="label" numberOfLines={1} color={color} style={textStyle}>
                          {label}
                        </AppText>
                        {hint ? (
                          <>
                            <AppText variant="label" color={color} style={textStyle}>
                              ·
                            </AppText>
                            <AppText variant="label" color={color} style={textStyle}>
                              {hint}
                            </AppText>
                          </>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              <ReviewPlaceField
                name={review.place?.name ?? null}
                onPress={() => setChoosingPlace(true)}
              />

              <View style={styles.facts}>
                <View style={styles.fact}>
                  <Icon name="dumbbell" size={15} color={colors.accent} />
                  <AppText variant="label" color={colors.textSecondary}>
                    {exerciseCount(review.list.length)}
                  </AppText>
                </View>
                {launching ? null : (
                  <>
                    <View style={styles.factDivider} />
                    <View style={styles.fact}>
                      <Icon name="clock" size={15} color={colors.warmup} />
                      <AppText variant="label" color={colors.textSecondary}>
                        {formatEstimate(draft.estimatedSeconds)}
                      </AppText>
                    </View>
                  </>
                )}
              </View>
            </View>

            <View style={styles.listHead}>
              <AppText variant="label" color={colors.textMuted} style={styles.listLabel}>
                EXERCÍCIOS
              </AppText>
              <View style={styles.listActions}>
                {groupSheets.canJoin ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      if (footGuarded()) return;
                      groupSheets.openJoin();
                    }}
                    style={({ pressed }) => [styles.listAdd, pressed && styles.listAddPressed]}
                  >
                    <Icon name="link" size={15} color={colors.accent} />
                    <AppText variant="label" color={colors.accent}>
                      Juntar
                    </AppText>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Adicionar exercício"
                  onPress={() => {
                    if (footGuarded()) return;
                    addPicker.open({ mode: 'multiple', exclude: listedIds });
                  }}
                  style={({ pressed }) => [styles.listAdd, pressed && styles.listAddPressed]}
                >
                  <Icon name="plus" size={15} color={colors.accent} />
                  <AppText variant="label" color={colors.accent}>
                    Adicionar
                  </AppText>
                </Pressable>
              </View>
            </View>
          </View>
        }
      />

      <View style={styles.footer}>
        <AppText variant="caption" color={colors.textMuted} style={styles.note}>
          {launching
            ? 'O treino é criado sem horário. Depois você preenche as séries e, se quiser, o início e o fim.'
            : 'O que você mudar aqui vale só para hoje.'}
        </AppText>
        <Button
          label={launching ? 'Lançar treino' : 'Iniciar treino'}
          icon={launching ? 'plus' : 'play'}
          variant="primary"
          disabled={review.list.length === 0}
          onPress={launching ? () => launch(date) : start}
        />
      </View>

      {groupSheets.sheets}

      <PlacePicker
        visible={choosingPlace}
        value={placeId}
        screen={SCREEN}
        onChoose={draft.selectPlace}
        onClose={() => setChoosingPlace(false)}
      />

      <RoutineSwitchSheet
        visible={switching}
        options={draft.options}
        nextDates={draft.nextDates}
        currentRoutineId={review.routineId}
        onSelect={(id) => {
          setSwitching(false);
          if (id !== review.routineId) draft.selectRoutine(id);
        }}
        onClose={() => setSwitching(false)}
      />
    </Screen>
  );
}

/** The place of the workout to start; held, a cut name is shown whole (mockup 223). */
function ReviewPlaceField({ name, onPress }: { name: string | null; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({ kind: 'place', name: name ?? NO_PLACE_LABEL });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Local: ${placeLabel(name)}`}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.place, pressed && styles.pressed]}
    >
      <View style={[styles.placeTile, { backgroundColor: colors.warmupTile }]}>
        <Icon name="map-pin" size={16} color={colors.warmup} />
      </View>
      <CutText
        testID="review-place-name"
        variant="body"
        numberOfLines={1}
        style={styles.placeName}
        boxStyle={styles.placeNameBox}
        onCutChange={whole.onCutChange}
      >
        {name ?? NO_PLACE_LABEL}
      </CutText>
      <Icon name="chevron-down" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fill: { flex: 1 },
    date: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
    // The routine panel of mockup 142 (77 · A1 at the app's real sizes).
    panel: {
      marginTop: spacing.sm,
      padding: 10,
      gap: 6,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    heading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      minHeight: 40,
      paddingLeft: spacing.xs,
    },
    name: { flex: 1 },
    routineName: { fontSize: 26, lineHeight: 30 },
    switch: {
      height: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    switchText: { fontFamily: fontFamilies.medium },
    pressed: { backgroundColor: colors.surface2 },
    rail: {
      flexGrow: 0,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    // Short names share the width; long ones push the rail past it, and it scrolls.
    railContent: { flexGrow: 1, padding: 3 },
    option: {
      flexGrow: 1,
      minWidth: 140,
      height: 42,
      flexDirection: 'row',
      gap: 4,
      paddingHorizontal: spacing.md,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionOn: { backgroundColor: colors.surface2 },
    optionText: { fontFamily: fontFamilies.medium },
    optionTextOn: { fontFamily: fontFamilies.semiBold },
    place: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 48,
      paddingLeft: 7,
      paddingRight: spacing.md,
      borderWidth: 1,
      borderColor: colors.line1,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
    },
    placeTile: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    placeNameBox: { flex: 1 },
    placeName: { fontFamily: fontFamilies.semiBold },
    facts: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 36,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    fact: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    factDivider: { width: 1, height: 18, backgroundColor: colors.line1 },
    listHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
      marginBottom: spacing.xs,
      paddingLeft: spacing.xs,
    },
    listActions: { flexDirection: 'row', alignItems: 'center' },
    listLabel: { fontSize: 12, lineHeight: 17, letterSpacing: 0.6 },
    // 48 dp to touch, drawn as a text link at the right of the label.
    listAdd: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.md,
    },
    listAddPressed: { backgroundColor: colors.surface1 },
    footer: { gap: spacing.md, paddingTop: spacing.md },
    note: { textAlign: 'center', fontFamily: fontFamilies.regular },
  });
