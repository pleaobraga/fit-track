import { StyleSheet, View } from 'react-native';

import {
  pickColumns,
  type ColumnIndex,
  type Diff,
  type NumberRow,
  type Value,
} from '@/domain/analysis/comparison';
import { ordinal, positionChangeText } from '@/domain/analysis/position';
import { formatIsoDayMonth } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { DiffValue } from './DiffValue';

type Triple<T> = [T, T, T];

const ALL_COLUMNS: readonly ColumnIndex[] = [0, 1, 2];

/** The width of the first column of the grid, the one of the date, in both the blocks and the header. */
export const DATE_COLUMN = 76;

/** How far inside the table's border its text starts, in the rows and in the column titles. */
export const TABLE_INSET = 12;

/** A number of the view (14 pt semibold) and, beside it, its unit smaller and muted (mockup 30, ".v30-v"). */
export function ValueCell({ value }: { value: Value }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="number-cell" style={styles.cell}>
      {/* A number and its unit stay together; a number that does not fit shrinks (mockup 221). */}
      <AppText testID="number-value" variant="body" numberOfLines={1} fit style={styles.value}>
        {value.text}
      </AppText>
      {value.unit === null ? null : (
        <AppText variant="caption" color={colors.textMuted} style={styles.unit}>
          {value.unit}
        </AppText>
      )}
    </View>
  );
}

/** The difference under a number, at the right of its column. */
export function DiffCell({ diff }: { diff: Diff }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.diffCell}>
      <DiffValue diff={diff} />
    </View>
  );
}

/**
 * What a screen reader says of the numbers of the columns shown (already picked): "maior carga
 * 75 kg, 5 kg a mais. reps 8, …".
 */
export function spokenColumns(
  headers: readonly string[] | undefined,
  values: readonly Value[],
  diffs: readonly Diff[] | null,
): string[] {
  return values.map((value, index) => {
    const amount =
      value.spoken ?? (value.unit === null ? value.text : `${value.text} ${value.unit}`);
    const parts = [headers === undefined ? amount : `${headers[index]} ${amount}`];
    const diff = diffs?.[index];
    if (diff !== undefined) parts.push(diff.spoken);
    return parts.join(', ');
  });
}

type Props = {
  row: NumberRow;
  /** The names of the three columns, read aloud before each number. */
  headers?: Triple<string>;
  /** The columns shown; the others are neither drawn nor read aloud. */
  columns?: readonly ColumnIndex[];
  /** The last row of the table: it closes the card with the bottom border and corners. */
  last?: boolean;
};

/** "1º exercício": where the exercise was in the workout (D35). */
export function positionText(position: number): string {
  return `${ordinal(position)} exercício`;
}

/**
 * One workout of the numbers view, a row of the single table of mockup 162 (D26): the date and,
 * under it, "1º exercício" at the left;
 * at the right, on a grid of equal columns, the three numbers (two when the load is left out) and, under each, how it
 * compares with the workout it is compared to, or the note that says there is none. A workout
 * whose position changed has its own tinted background and says from where, underneath. The whole
 * block is one stop for a screen reader: date, position, each number with its difference.
 */
export function NumberBlock({ row, headers, columns = ALL_COLUMNS, last = false }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const changed = row.changedFrom !== null;
  const values = pickColumns(row.values, columns);
  const diffs = row.diffs === null ? null : pickColumns(row.diffs, columns);
  const spoken = [
    `${formatIsoDayMonth(row.date)}, ${positionText(row.position)}`,
    ...spokenColumns(headers && pickColumns(headers, columns), values, diffs),
  ];
  if (row.note !== null) spoken.push(row.note);
  if (row.changedFrom !== null) spoken.push(positionChangeText(row.changedFrom, row.position));

  return (
    <View
      testID={`number-block-${row.workoutId}`}
      accessible
      accessibilityLabel={spoken.join('. ')}
      style={[styles.block, changed && styles.changed, last && styles.last]}
    >
      <View style={styles.grid}>
        <View style={styles.dateColumn}>
          <AppText variant="body" style={styles.date}>
            {formatIsoDayMonth(row.date)}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} style={styles.position}>
            {positionText(row.position)}
          </AppText>
        </View>
        <View style={styles.columns}>
          <View style={styles.line}>
            {values.map((value, index) => (
              <ValueCell key={index} value={value} />
            ))}
          </View>
          {diffs !== null ? (
            <View style={styles.line}>
              {diffs.map((diff, index) => (
                <DiffCell key={index} diff={diff} />
              ))}
            </View>
          ) : row.note !== null ? (
            <AppText variant="caption" color={colors.textMuted} style={styles.note}>
              {row.note}
            </AppText>
          ) : null}
        </View>
      </View>
      {row.changedFrom !== null ? (
        <AppText variant="caption" color={colors.accent} style={styles.changedText}>
          {positionChangeText(row.changedFrom, row.position)}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // A row of the single table (mockup 162): the sides of the card, a hairline above it (under the
    // column titles for the first one); the last one closes the card.
    block: {
      paddingVertical: 10,
      paddingHorizontal: TABLE_INSET,
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    changed: { backgroundColor: colors.accentSurface },
    last: {
      borderBottomWidth: 1,
      borderBottomLeftRadius: radius.lg,
      borderBottomRightRadius: radius.lg,
    },
    grid: { flexDirection: 'row', alignItems: 'flex-start' },
    dateColumn: { width: DATE_COLUMN },
    date: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 20 },
    position: { fontSize: 11, lineHeight: 15, marginTop: 1 },
    // Equal columns (three, or two without the load); the second line sits 3 under the first.
    columns: { flex: 1, rowGap: 3 },
    line: { flexDirection: 'row' },
    cell: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'flex-end',
      paddingLeft: 8,
    },
    diffCell: { flex: 1, alignItems: 'flex-end' },
    value: { flexShrink: 1, fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 20 },
    unit: { flexShrink: 0, fontSize: 10.5, lineHeight: 15, marginLeft: 2 },
    note: { fontSize: 11, lineHeight: 16, textAlign: 'right' },
    changedText: { fontSize: 11, lineHeight: 16, marginTop: 3 },
  });
