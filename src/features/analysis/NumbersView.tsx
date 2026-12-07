import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  NUMBER_HEADERS,
  numberRows,
  pickColumns,
  positionSummary,
  SUMMARY_HEADERS,
  visibleColumns,
  type CompareMode,
  type NumberRow,
} from '@/domain/analysis/comparison';
import { TIMED_SETS_NOTE } from '@/domain/analysis/work';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import type { ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Segmented } from '@/ui/Segmented';

import { RowGap } from './ChartsView';
import { DATE_COLUMN, NumberBlock } from './NumberBlock';
import { PositionSummary } from './PositionSummary';
import type { Evolution } from './useEvolution';

const COMPARE_OPTIONS: { value: CompareMode; label: string }[] = [
  { value: 'previous', label: 'vez anterior' },
  { value: 'samePosition', label: 'mesma posição' },
];

/**
 * The workouts of the numbers view, newest first, each with its differences to the workout it is
 * compared to. A screen that is showing the other view passes `enabled: false` and builds nothing.
 */
export function useNumberRows(evolution: Evolution, enabled = true): NumberRow[] {
  const { points, measure, compare } = evolution;
  return useMemo(
    () => (enabled ? numberRows(points, measure, compare) : []),
    [enabled, points, measure, compare],
  );
}

/**
 * What the numbers view puts above its blocks (mockup 30, frames 2 to 4): the summary per
 * position when the period has more than one, the line that says what the workouts are compared
 * with, and the names of the columns shown (three, or two for a timed exercise with no load). The screen puts it at the head of its list.
 */
export function NumbersHeader({ evolution }: { evolution: Evolution }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { points, measure, compare, setCompare } = evolution;
  const summary = useMemo(() => positionSummary(points, measure), [points, measure]);
  const columns = useMemo(() => visibleColumns(points, measure), [points, measure]);

  return (
    <View>
      {measure === 'time' ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.note}>
          {TIMED_SETS_NOTE}
        </AppText>
      ) : null}
      {summary !== null ? (
        <PositionSummary
          cards={summary.cards}
          caption={summary.caption}
          headers={SUMMARY_HEADERS[measure]}
          columns={columns}
        />
      ) : null}
      <View style={styles.compare}>
        <AppText variant="caption" color={colors.textMuted}>
          Comparar com
        </AppText>
        <Segmented options={COMPARE_OPTIONS} value={compare} onChange={setCompare} compact />
      </View>
      <View testID="numbers-headers" style={styles.headers}>
        <View style={styles.dateSpace} />
        {pickColumns(NUMBER_HEADERS[measure], columns).map((header) => (
          <AppText
            key={header}
            variant="caption"
            color={colors.textFaint}
            numberOfLines={1}
            style={styles.header}
          >
            {header}
          </AppText>
        ))}
      </View>
    </View>
  );
}

/**
 * The numbers view of an exercise (mockup 30): the header and one block per workout, newest
 * first. The screen does not mount this one: it feeds the same header and blocks to its own
 * virtualized list, so a period of hundreds of workouts is not drawn at once.
 */
export function NumbersView({ evolution }: { evolution: Evolution }) {
  const rows = useNumberRows(evolution);
  const headers = NUMBER_HEADERS[evolution.measure];
  const columns = useMemo(
    () => visibleColumns(evolution.points, evolution.measure),
    [evolution.points, evolution.measure],
  );
  return (
    <View>
      <NumbersHeader evolution={evolution} />
      {rows.map((row, index) => (
        <View key={row.workoutId}>
          {index > 0 ? <RowGap /> : null}
          <NumberBlock row={row} headers={headers} columns={columns} />
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    note: { marginTop: 12 },
    // Mockup 30, ".v30-cmp": 10 under what is above, the label at the left and the choice at the right.
    compare: {
      marginTop: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    // ".v30-hd": 12 above, a thin line under, columns right-aligned over the numbers.
    // As far in as the numbers of a block: its 1 dp border and its 8 dp inside.
    headers: {
      flexDirection: 'row',
      marginTop: 12,
      paddingHorizontal: 9,
      paddingBottom: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    dateSpace: { width: DATE_COLUMN },
    header: { flex: 1, fontSize: 10.5, lineHeight: 15, textAlign: 'right' },
  });
