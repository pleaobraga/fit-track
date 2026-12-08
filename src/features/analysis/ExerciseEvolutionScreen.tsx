import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { NUMBER_HEADERS, visibleColumns, type NumberRow } from '@/domain/analysis/comparison';
import { csvFileName, csvTable, toCsv } from '@/domain/analysis/csv';
import { ALL_PLACES_KEY } from '@/domain/analysis/placeFilter';
import { inPeriod, PERIOD_OPTIONS } from '@/domain/analysis/period';
import type { Measure } from '@/domain/measure';
import { reportError } from '@/errors/reportError';
import { spacing } from '@/theme/tokens';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Tag } from '@/ui/Tag';
import { TopBar } from '@/ui/TopBar';

import { TopBarIconButton } from '../workout/WorkoutTopBar';
import { ChartsView, RowGap, WorkoutRow, workoutRows, type WorkoutRowData } from './ChartsView';
import { EmptyState } from './EmptyState';
import { ExportSheet, type ExportScope } from './ExportSheet';
import { NumberBlock } from './NumberBlock';
import { NumbersHeader, useNumberRows } from './NumbersView';
import { PlaceFilterStrip } from './PlaceFilterStrip';
import { shareCsv } from './shareCsv';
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
 * group, the period (and, for an exercise with sets of both measures, the measure), the row of
 * places (when the exercise was done at more than one in the period) and the view chosen. The
 * charts and the list of workouts go in one virtualized list, so a history of years does not draw
 * hundreds of rows at once. An exercise that does not exist has no evolution: the screen goes
 * back, once, and draws nothing meanwhile. The export button opens the sheet (mockup 31) that
 * picks the period of the screen or the whole history; the file goes out through Android's share
 * panel and nothing says it worked.
 */
export default function ExerciseEvolutionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const evolution = useEvolution(firstParam(params.id));
  const { exercise, failed, sessions, points, measure, measures, period, view } = evolution;
  const [exportOpen, setExportOpen] = useState(false);
  // True from the press of "Exportar" until the share promise settles (it stays pending while the
  // panel is open). A ref, not state: nothing is drawn from it, and no update reaches an unmounted
  // screen.
  const exporting = useRef(false);

  const missing = exercise === null && !failed;
  const left = useRef(false);
  useEffect(() => {
    if (!missing || left.current) return;
    left.current = true;
    router.back();
    // `router` may be a new object on every render; only the exercise being missing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  // What goes in the list under the header: the workouts under the charts, or the blocks of the
  // numbers view; only the one of the view chosen is built.
  const rows = useMemo(() => (view === 'charts' ? workoutRows(points) : []), [view, points]);
  const numberBlocks = useNumberRows(evolution, view === 'numbers');
  const columns = useMemo(() => visibleColumns(points, measure), [points, measure]);
  const periodSessions = useMemo(
    () => sessions.filter((session) => inPeriod(session.date, period, evolution.today)),
    [sessions, period, evolution.today],
  );

  // A failed read leaves the way back and nothing else; the error was reported.
  if (failed) {
    return (
      <Screen>
        <TopBar title="Evolução" onBack={() => router.back()} />
      </Screen>
    );
  }
  if (exercise === null) return null;

  const exportCsv = async (scope: ExportScope) => {
    setExportOpen(false);
    if (exporting.current) return;
    exporting.current = true;
    try {
      const chosen = scope === 'period' ? periodSessions : sessions;
      await shareCsv(
        csvFileName(exercise.name, evolution.today),
        toCsv(csvTable(chosen, exercise.name)),
      );
    } catch (error) {
      reportError(error, { screen: 'Evolução', action: 'exportar CSV' });
    } finally {
      exporting.current = false;
    }
  };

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
    body = <NumbersHeader evolution={evolution} />;
  }

  const header = (
    <View>
      <TapText
        testID="exercise-evolution-name"
        fullText={{ kind: 'exercise', name: exercise.name, group: exercise.groupName }}
        variant="title"
        numberOfLines={2}
        style={styles.name}
      >
        {exercise.name}
      </TapText>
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
      {evolution.places.length > 0 ? (
        <PlaceFilterStrip
          choices={evolution.places}
          value={evolution.place}
          onChange={evolution.setPlace}
        />
      ) : null}
      {body}
    </View>
  );

  // The two lists are the same list: the same props, the same window. The cards under the charts
  // leave a gap between them; the rows of the numbers table touch (mockup 162).
  const listProps = {
    testID: 'evolution-list',
    style: styles.list,
    contentContainerStyle: styles.listContent,
    initialNumToRender: INITIAL_ROWS,
  };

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
              onPress={() => setExportOpen(true)}
            />
          </>
        }
      />
      {view === 'numbers' ? (
        <FlatList<NumberRow>
          // A key per view: the list starts at the top when the view changes.
          key="numbers"
          {...listProps}
          showsVerticalScrollIndicator={false}
          data={numberBlocks}
          keyExtractor={(row) => row.workoutId}
          renderItem={({ item, index }) => (
            <NumberBlock
              row={item}
              headers={NUMBER_HEADERS[measure]}
              columns={columns}
              last={index === numberBlocks.length - 1}
            />
          )}
          ListHeaderComponent={header}
        />
      ) : (
        <FlatList<WorkoutRowData>
          key="charts"
          {...listProps}
          ItemSeparatorComponent={RowGap}
          showsVerticalScrollIndicator={false}
          data={rows}
          keyExtractor={(row) => row.point.workoutId}
          renderItem={({ item }) => (
            <WorkoutRow
              row={item}
              measure={measure}
              showPlace={evolution.places.length > 0 && evolution.place === ALL_PLACES_KEY}
              onPress={() => router.push(`/analysis/workout/${item.point.workoutId}`)}
            />
          )}
          ListHeaderComponent={header}
        />
      )}
      <ExportSheet
        visible={exportOpen}
        exerciseName={exercise.name}
        period={period}
        periodHasSets={periodSessions.length > 0}
        onExport={(scope) => void exportCsv(scope)}
        onClose={() => setExportOpen(false)}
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
