import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { listRoutineWorkSets } from '@/db/repositories/analysisQueries';
import { getRoutineDraft } from '@/db/repositories/routines';
import type { Db } from '@/db/types';
import type { SliceWorkout } from '@/domain/analysis/slices';
import type { StackedPoint } from '@/domain/analysis/stackedEvolution';
import { formatWorkNumber } from '@/domain/analysis/work';
import { formatIsoDayMonth } from '@/domain/dates';
import { placeLabel } from '@/domain/places';
import { draftVariationLabels } from '@/domain/routines/recurrence';
import { routineGroups } from '@/domain/routines/validate';
import type { TitleParts } from '@/domain/workouts/titles';
import { formatMinutes } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';
import { TopBar } from '@/ui/TopBar';

import { dayParts } from './ChartsView';
import { DiffValue } from './DiffValue';
import { StackedControls } from './StackedEvolutionView';
import { useStackedEvolution, type StackedRead } from './useStackedEvolution';

const INITIAL_ROWS = 10;
const SECOND_MS = 1000;

type Routine = { parts: TitleParts; groups: string[] };

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** The routine as it is now (its name, the variation's label when it has several, its groups) and its workouts. */
function readRoutine(db: Db, id: string, variationIndex: number): StackedRead<Routine> {
  const found = getRoutineDraft(db, id);
  if (found === null) return { subject: null, sessions: [] };
  const { draft } = found;
  const labels = draftVariationLabels(draft);
  const variation = draft.variations[variationIndex];
  return {
    subject: {
      parts: {
        name: draft.name,
        variation: labels.length > 1 ? (labels[variationIndex] ?? null) : null,
      },
      groups: routineGroups({ ...draft, variations: variation ? [variation] : [] }),
    },
    sessions: listRoutineWorkSets(db, id, variationIndex),
  };
}

type Row = { point: StackedPoint; session: SliceWorkout | undefined };

/**
 * A workout of the routine (mockup 199, option 1): the day in a square, its minutes ("–" without
 * times) and its place, the work and the difference to the one before ("primeira vez" for the
 * first of the period), and the chevron; it opens the analysis of the workout.
 */
function RoutineWorkoutRow({ row, onPress }: { row: Row; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { point, session } = row;
  const date = dayParts(point.date);
  const minutes =
    session !== undefined && session.timesKnown
      ? formatMinutes(session.elapsedMs / SECOND_MS)
      : '–';
  const place = placeLabel(session?.placeName ?? null);
  const work = formatWorkNumber(point.total);
  return (
    <Pressable
      testID={`routine-row-${point.workoutId}`}
      accessibilityRole="button"
      accessibilityLabel={[
        formatIsoDayMonth(point.date),
        minutes === '–' ? 'horário não informado' : minutes,
        place,
        `${work} kg`,
        point.diff === null ? 'primeira vez' : point.diff.spoken,
      ].join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.day}>
        <AppText variant="number" style={styles.dayNumber}>
          {date.day}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.dayMonth}>
          {date.month}
        </AppText>
      </View>
      <View style={styles.rowText}>
        <AppText variant="body" style={styles.minutes}>
          {minutes}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
          {place}
        </AppText>
      </View>
      <View style={styles.values}>
        {/* Two texts on one baseline: a unit inside the figure's line has its "g" cut. */}
        <View style={styles.total}>
          <AppText variant="caption" style={styles.work}>
            {work}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} style={styles.unit}>
            kg
          </AppText>
        </View>
        {point.diff === null ? (
          <AppText variant="caption" color={colors.textMuted} style={styles.first}>
            primeira vez
          </AppText>
        ) : (
          <DiffValue diff={point.diff} />
        )}
      </View>
      <Icon name="chevron-right" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

function RowGap() {
  return <View style={staticStyles.gap} />;
}

/**
 * The evolution of a routine (mockups 198, option 2, and 199, option 1): the routine and the groups
 * of its variation, the period, the row of places, the work of each workout stacked by group, and
 * the workouts of the routine. Only the variation it was opened from is seen, at the place of the
 * workout it was opened from, with that workout selected. A routine that no longer exists goes
 * back, once.
 */
export default function RoutineEvolutionScreen() {
  const router = useRouter();
  const db = useDb();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{
    id?: string | string[];
    variation?: string | string[];
    place?: string | string[];
    from?: string | string[];
  }>();
  const id = firstParam(params.id);
  const variationIndex = Number(firstParam(params.variation)) || 0;
  const read = useCallback(() => readRoutine(db, id, variationIndex), [db, id, variationIndex]);
  const evolution = useStackedEvolution(read, {
    by: 'group',
    initialPlace: firstParam(params.place) || null,
    initialWorkoutId: firstParam(params.from) || null,
    errorScreen: 'Evolução da ficha',
  });
  const { subject, failed, points, sessions } = evolution;

  const missing = subject === null && !failed;
  const left = useRef(false);
  useEffect(() => {
    if (!missing || left.current) return;
    left.current = true;
    router.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  const rows = useMemo<Row[]>(() => {
    const byId = new Map(sessions.map((session) => [session.workoutId, session]));
    return [...points].reverse().map((point) => ({ point, session: byId.get(point.workoutId) }));
  }, [points, sessions]);

  if (failed) {
    return (
      <Screen>
        <TopBar title="Evolução" onBack={() => router.back()} />
      </Screen>
    );
  }
  if (subject === null) return null;

  const header = (
    <View>
      <TapRoutineTitle
        testID="routine-evolution-title"
        parts={subject.parts}
        variant="title"
        numberOfLines={2}
        textStyle={styles.name}
        style={styles.title}
      />
      {subject.groups.length > 0 ? (
        <View testID="routine-groups" style={styles.tags}>
          {subject.groups.map((group) => (
            <Tag key={group} label={group} />
          ))}
        </View>
      ) : null}
      <StackedControls evolution={evolution} title="Trabalho por treino" />
      {points.length > 0 ? (
        <AppText variant="label" color={colors.textMuted} style={styles.section}>
          TREINOS DESTA FICHA
        </AppText>
      ) : null}
    </View>
  );

  return (
    <Screen>
      <TopBar title="Evolução" onBack={() => router.back()} />
      <FlatList<Row>
        testID="routine-evolution-list"
        style={staticStyles.list}
        contentContainerStyle={staticStyles.listContent}
        initialNumToRender={INITIAL_ROWS}
        showsVerticalScrollIndicator={false}
        data={rows}
        keyExtractor={(row) => row.point.workoutId}
        ItemSeparatorComponent={RowGap}
        renderItem={({ item }) => (
          <RoutineWorkoutRow
            row={item}
            onPress={() => router.push(`/analysis/workout/${item.point.workoutId}`)}
          />
        )}
        ListHeaderComponent={header}
      />
    </Screen>
  );
}

const staticStyles = StyleSheet.create({
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.xl },
  gap: { height: 10 },
});

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    title: { marginTop: spacing.md },
    name: { lineHeight: 36 },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
    section: { marginTop: spacing.lg, marginBottom: spacing.sm, letterSpacing: 0.6 },
    row: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    pressed: { opacity: 0.6 },
    day: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayNumber: { fontSize: 18, lineHeight: 19 },
    dayMonth: {
      fontFamily: fontFamilies.semiBold,
      fontSize: 9.5,
      lineHeight: 12,
      letterSpacing: 0.5,
    },
    rowText: { flex: 1, minWidth: 0 },
    minutes: { fontFamily: fontFamilies.semiBold, fontSize: 15, lineHeight: 20 },
    values: { flexShrink: 0, alignItems: 'flex-end' },
    total: { flexDirection: 'row', alignItems: 'baseline' },
    work: {
      fontFamily: fontFamilies.condensedSemiBold,
      color: colors.text,
      fontSize: 20,
      lineHeight: 24,
    },
    unit: { marginLeft: 3 },
    first: { fontFamily: fontFamilies.medium },
  });
