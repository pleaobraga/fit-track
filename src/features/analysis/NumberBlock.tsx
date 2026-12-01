import { StyleSheet, View } from 'react-native';

import type { Diff, NumberRow, Value } from '@/domain/analysis/comparison';
import { ordinal, positionChangeText } from '@/domain/analysis/position';
import { formatIsoDayMonth } from '@/domain/dates';
import { colors, fontFamilies, radius } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { DiffValue } from './DiffValue';
import { PositionChip } from './PositionChip';

type Triple<T> = [T, T, T];

/** The width of the first column of the grid, the one of the date, in both the blocks and the header. */
export const DATE_COLUMN = 70;

/** A number of the view (14 pt semibold) and, beside it, its unit smaller and muted (mockup 30, ".v30-v"). */
export function ValueCell({ value }: { value: Value }) {
  return (
    <View style={styles.cell}>
      <AppText variant="body" style={styles.value}>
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
  return (
    <View style={styles.diffCell}>
      <DiffValue diff={diff} />
    </View>
  );
}

/** What a screen reader says of three numbers: "maior carga 75 kg, 5 kg a mais. reps 8, …". */
export function spokenColumns(
  headers: Triple<string> | undefined,
  values: Triple<Value>,
  diffs: Triple<Diff> | null,
): string[] {
  return values.map((value, index) => {
    const amount = value.unit === null ? value.text : `${value.text} ${value.unit}`;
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
};

/**
 * One workout of the numbers view (mockup 30, ".v30-r"): the date and the position at the left;
 * at the right, on a grid of three equal columns, the three numbers and, under each, how it
 * compares with the workout it is compared to, or the note that says there is none. A workout
 * whose position changed has its own tinted background and says from where, underneath. The whole
 * block is one stop for a screen reader: date, position, each number with its difference.
 */
export function NumberBlock({ row, headers }: Props) {
  const changed = row.changedFrom !== null;
  const spoken = [
    `${formatIsoDayMonth(row.date)}, ${ordinal(row.position)}`,
    ...spokenColumns(headers, row.values, row.diffs),
  ];
  if (row.note !== null) spoken.push(row.note);
  if (row.changedFrom !== null) spoken.push(positionChangeText(row.changedFrom, row.position));

  return (
    <View
      testID={`number-block-${row.workoutId}`}
      accessible
      accessibilityLabel={spoken.join('. ')}
      style={[styles.block, changed && styles.changed]}
    >
      <View style={styles.grid}>
        <View style={styles.dateColumn}>
          <AppText variant="body" style={styles.date}>
            {formatIsoDayMonth(row.date)}
          </AppText>
          <View style={styles.chip}>
            <PositionChip position={row.position} changed={changed} />
          </View>
        </View>
        <View style={styles.columns}>
          <View style={styles.line}>
            {row.values.map((value, index) => (
              <ValueCell key={index} value={value} />
            ))}
          </View>
          {row.diffs !== null ? (
            <View style={styles.line}>
              {row.diffs.map((diff, index) => (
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

const styles = StyleSheet.create({
  // The list leaves the gap between two blocks. The background reaches 8 past the content (the
  // list's own overhang, mockup 30 ".v30-r": margin 0 -10) so the text stays in line with the
  // column header and the rest of the screen.
  block: {
    marginHorizontal: -8,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: radius.md,
  },
  changed: { backgroundColor: colors.accentSurface },
  grid: { flexDirection: 'row', alignItems: 'flex-start' },
  dateColumn: { width: DATE_COLUMN },
  date: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 20 },
  chip: { marginTop: 3 },
  // Three equal columns; the second line sits 3 under the first.
  columns: { flex: 1, rowGap: 3 },
  line: { flexDirection: 'row' },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end' },
  diffCell: { flex: 1, alignItems: 'flex-end' },
  value: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 20 },
  unit: { fontSize: 10.5, lineHeight: 15, marginLeft: 2 },
  note: { fontSize: 11, lineHeight: 16, textAlign: 'right' },
  changedText: { fontSize: 11, lineHeight: 16, marginTop: 3 },
});
