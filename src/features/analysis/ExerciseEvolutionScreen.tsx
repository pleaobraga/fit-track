import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { PERIOD_OPTIONS } from '@/domain/analysis/period';
import type { Measure } from '@/domain/measure';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Tag } from '@/ui/Tag';
import { TopBar } from '@/ui/TopBar';

import { TopBarIconButton } from '../workout/WorkoutTopBar';
import { ChartsView, RowGap, WorkoutRow, workoutRows, type WorkoutRowData } from './ChartsView';
import { EmptyState } from './EmptyState';
import { useEvolution } from './useEvolution';
import { ViewSwitch } from './ViewSwitch';

const MEASURE_OPTIONS: { value: Measure; label: string }[] = [
  { value: 'reps', label: 'Repetições' },
  { value: 'time', label: 'Tempo' },
];

const INITIAL_ROWS = 10;

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * The evolution of one exercise (mockup 32, third row, "Proposta B"; 29; 15, frame 4): the top bar
 * with the switch between the charts and the numbers and the export button, the name and the
 * group, the period (and, for an exercise with sets of both measures, the measure), and the view
 * chosen. The charts and the list of workouts go in one virtualized list, so a history of years
 * does not draw hundreds of rows at once. An exercise that does not exist has no evolution: the
 * screen goes back, once, and draws nothing meanwhile.
 */
export default function ExerciseEvolutionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const evolution = useEvolution(firstParam(params.id));
  const { exercise, failed, sessions, points, measure, measures, period, view } = evolution;

  const missing = exercise === null && !failed;
  const left = useRef(false);
  useEffect(() => {
    if (!missing || left.current) return;
    left.current = true;
    router.back();
    // `router` may be a new object on every render; only the exercise being missing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  // The list under the charts; the numbers view brings its own.
  const rows = useMemo(() => (view === 'charts' ? workoutRows(points) : []), [view, points]);

  // A failed read leaves the way back and nothing else; the error was reported.
  if (failed) {
    return (
      <Screen>
        <TopBar title="Evolução" onBack={() => router.back()} />
      </Screen>
    );
  }
  if (exercise === null) return null;

  const neverDone = sessions.length === 0;
  let body;
  if (neverDone) {
    body = (
      <View style={styles.empty}>
        <EmptyState
          icon="chart"
          title="Este exercício ainda não foi feito"
          message="Os gráficos aparecem depois do primeiro treino com ele."
        />
      </View>
    );
  } else if (points.length === 0) {
    body = (
      <View style={styles.empty}>
        <EmptyState icon="chart" title="Nenhum treino neste período" />
      </View>
    );
  } else if (view === 'charts') {
    body = <ChartsView evolution={evolution} />;
  } else {
    // The numbers view (task 16) is mounted here: <NumbersView evolution={evolution} />.
    body = null;
  }

  const header = (
    <View>
      <AppText variant="title" numberOfLines={2} style={styles.name}>
        {exercise.name}
      </AppText>
      <View style={styles.tag}>
        <Tag label={exercise.groupName} />
      </View>
      <View
        style={[styles.period, neverDone && styles.off]}
        pointerEvents={neverDone ? 'none' : 'auto'}
        importantForAccessibility={neverDone ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={neverDone}
      >
        <Segmented options={PERIOD_OPTIONS} value={period} onChange={evolution.setPeriod} />
      </View>
      {measures.length > 1 ? (
        <View style={styles.measure}>
          <Segmented options={MEASURE_OPTIONS} value={measure} onChange={evolution.setMeasure} />
        </View>
      ) : null}
      {body}
    </View>
  );

  return (
    <Screen>
      <TopBar
        title="Evolução"
        onBack={() => router.back()}
        right={
          <>
            <ViewSwitch value={view} onChange={evolution.setView} />
            <TopBarIconButton
              icon="download"
              label="Exportar dados"
              disabled={neverDone}
              // The export sheet is opened here (task 17).
              onPress={() => undefined}
            />
          </>
        }
      />
      <FlatList<WorkoutRowData>
        testID="evolution-list"
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={rows}
        keyExtractor={(row) => row.point.workoutId}
        renderItem={({ item }) => (
          <WorkoutRow
            row={item}
            measure={measure}
            onPress={() => router.push(`/analysis/workout/${item.point.workoutId}`)}
          />
        )}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={header}
        initialNumToRender={INITIAL_ROWS}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The list reaches 8 past the screen's margin, so the tinted block of a row is not cut off by it
  // and its text still lines up with the rest of the screen.
  list: { flex: 1, marginHorizontal: -8 },
  listContent: { paddingHorizontal: 8, paddingBottom: spacing.xl },
  // Mockup 32: the name at 34 px, 12 under the bar; the group 8 under the name.
  name: { marginTop: spacing.md, lineHeight: 36 },
  tag: { marginTop: spacing.sm },
  period: { marginTop: spacing.md },
  // Mockup 15, ".seg4.off".
  off: { opacity: 0.4 },
  measure: { marginTop: spacing.sm },
  // Mockup 15, ".quiet": 96 under the period.
  empty: { marginTop: 96 },
});
