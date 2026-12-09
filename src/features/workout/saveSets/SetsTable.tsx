import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { formatLoad } from '@/domain/load';
import { workLoadGrams } from '@/domain/loadType';
import { formatSetTime } from '@/domain/measure';
import type { SetsOffer } from '@/domain/routines/saveSets';
import type { SetDraft } from '@/domain/routines/types';
import { extraCells, setTitle, subColumns } from '@/domain/techniques/columns';
import { setLabel } from '@/domain/workouts/progress';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { headLeft } from '../loadsTableLayout';

/** The narrowest a set's column gets: six sets fit the 360 dp screen; past that the table scrolls sideways. */
const MIN_COLUMN = 42;
const LABELS_WIDTH = 56;
const DASH = '–';

type Cell = { text: string; color?: string; struck?: boolean };
/** A row: for each set, its cells, one per narrow column (`subColumns`). */
type Row = { label: string; cells: Cell[][] };

function load(grams: number | null, offer: SetsOffer): string {
  return grams === null ? DASH : formatLoad(workLoadGrams(grams, offer.loadType));
}

/** A timed exercise's sets carry seconds and no reps: its second row is the time. */
function isTimed(sets: readonly SetDraft[]): boolean {
  return (
    sets.length > 0 && sets.every((set) => set.reps === null && (set.seconds ?? null) !== null)
  );
}

function secondValue(set: SetDraft, timed: boolean): string {
  if (timed)
    return set.seconds === null || set.seconds === undefined ? DASH : formatSetTime(set.seconds);
  return set.reps === null ? DASH : String(set.reps);
}

/**
 * A planned set's loads by narrow column (the set's own load for a plain set) and its second row:
 * each part's planned pair, an extra's short name over its planned amount.
 */
function plannedColumns(
  set: SetDraft,
  offer: SetsOffer,
  timed: boolean,
): { load: string; second: string; extra: boolean }[] {
  const subs = subColumns(set.technique);
  if (subs.length === 0) {
    return [{ load: load(set.loadGrams, offer), second: secondValue(set, timed), extra: false }];
  }
  const parts = set.technique?.parts?.items ?? [];
  return subs.map((sub) => {
    if (sub.kind === 'extra') {
      const cells = extraCells(sub.extra, sub.extra.plannedAmount);
      return { load: cells.name, second: cells.amount ?? DASH, extra: true };
    }
    const part = parts[sub.index];
    if (part === undefined) {
      return { load: load(set.loadGrams, offer), second: secondValue(set, timed), extra: false };
    }
    return {
      load: load(part.plannedLoadGrams, offer),
      second: part.plannedReps === null ? DASH : String(part.plannedReps),
      extra: false,
    };
  });
}

function rowsOf(offer: SetsOffer, colors: ColorPalette): Row[] {
  const timed = isTimed(offer.next);
  const next = offer.next.map((set) => plannedColumns(set, offer, timed));
  const extraColor = (extra: boolean) => (extra ? colors.workSet : undefined);
  if (offer.kind === 'sets') {
    return [
      {
        label: 'carga',
        cells: next.map((set) =>
          set.map((sub) => ({ text: sub.load, color: extraColor(sub.extra) })),
        ),
      },
      {
        label: timed ? 'tempo' : 'reps',
        cells: next.map((set) =>
          set.map((sub) => ({ text: sub.second, color: extraColor(sub.extra) })),
        ),
      },
    ];
  }
  // Loads: the sets are the routine's, so both rows have the same narrow columns.
  const planned = offer.planned.map((set) => plannedColumns(set, offer, timed));
  return [
    {
      label: 'na ficha',
      cells: planned.map((set, index) =>
        set.map((sub, at) => {
          const changed = sub.load !== next[index]?.[at]?.load;
          return {
            text: sub.load,
            color: sub.extra ? colors.workSet : colors.textMuted,
            struck: changed && !sub.extra,
          };
        }),
      ),
    },
    {
      label: 'hoje',
      cells: next.map((set, index) =>
        set.map((sub, at) => {
          const changed = sub.load !== planned[index]?.[at]?.load;
          return {
            text: sub.load,
            color: sub.extra ? colors.workSet : changed ? colors.accent : colors.text,
          };
        }),
      ),
    },
  ];
}

/**
 * The sets of the sheet as one table (mockups 214 and 216 · Tela 4): a column per set named "Aquec. 1",
 * "Trab. 2" in its kind's colour, the row names fixed on the left. Sets: today's load and reps (or time),
 * which become the routine's. Loads: the routine's load, struck where it changes, over today's, in the
 * accent where it changed. The columns share the width while each keeps 42 dp; past that it scrolls.
 */
export function SetsTable({ offer }: { offer: SetsOffer }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [width, setWidth] = useState(0);
  const sets = offer.next;
  const rows = rowsOf(offer, colors);
  const spans = rows[0]?.cells.map((set) => set.length) ?? sets.map(() => 1);
  const count = spans.reduce((sum, span) => sum + span, 0);
  const column = Math.max(MIN_COLUMN, (width - LABELS_WIDTH) / Math.max(count, 1));
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  // The name of a set follows the scroll inside its own columns (mockup 246 · Tela 2).
  const [viewport, setViewport] = useState(0);
  const [offset, setOffset] = useState(0);
  const [nameWidths, setNameWidths] = useState<Record<number, number>>({});
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setOffset(event.nativeEvent.contentOffset.x);
  const starts = spans.map(
    (_, index) => spans.slice(0, index).reduce((sum, span) => sum + span, 0) * column,
  );

  return (
    <View style={styles.table} onLayout={onLayout}>
      <View style={[styles.labels, { width: LABELS_WIDTH }]}>
        <View style={styles.head} />
        {rows.map((row, rowIndex) => (
          <View
            key={row.label}
            style={[styles.cell, styles.labelCell, rowIndex > 0 && styles.rowLine]}
          >
            <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
              {row.label}
            </AppText>
          </View>
        ))}
      </View>
      <ScrollView
        testID="sets-table-scroll"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
      >
        {sets.map((set, index) => (
          <View key={index} style={[styles.column, { width: column * (spans[index] ?? 1) }]}>
            <View style={styles.head}>
              <View
                testID={`sets-table-head-${index}`}
                style={[
                  styles.headFloat,
                  nameWidths[index] === undefined
                    ? styles.headWhole
                    : {
                        left: headLeft({
                          start: starts[index] ?? 0,
                          width: column * (spans[index] ?? 1),
                          headWidth: nameWidths[index]!,
                          offset,
                          viewport,
                        }),
                      },
                ]}
              >
                <View
                  testID={`sets-table-head-${index}-text`}
                  onLayout={(event: LayoutChangeEvent) => {
                    const measured = event.nativeEvent.layout.width;
                    setNameWidths((known) =>
                      known[index] === measured ? known : { ...known, [index]: measured },
                    );
                  }}
                >
                  <AppText
                    variant="caption"
                    numberOfLines={1}
                    fit
                    color={set.kind === 'warmup' ? colors.warmupSet : colors.workSet}
                    style={styles.headText}
                  >
                    {setTitle(setLabel(sets, index), set.technique)}
                  </AppText>
                </View>
              </View>
            </View>
            {rows.map((row, rowIndex) => (
              <View
                key={row.label}
                style={[styles.cell, styles.subRow, rowIndex > 0 && styles.rowLine]}
              >
                {(row.cells[index] ?? [{ text: DASH }]).map((cell, at) => (
                  <View key={at} style={[styles.subCell, at > 0 && styles.subLine]}>
                    <AppText
                      testID={cell.struck ? 'old-load' : undefined}
                      variant="caption"
                      numberOfLines={1}
                      color={cell.color ?? colors.text}
                      style={[styles.value, cell.struck && styles.struck]}
                    >
                      {cell.text}
                    </AppText>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    table: {
      flexDirection: 'row',
      marginTop: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      overflow: 'hidden',
    },
    labels: { paddingLeft: 8 },
    scroll: { flex: 1 },
    column: { borderLeftWidth: 1, borderLeftColor: colors.line1 },
    head: {
      height: 26,
      justifyContent: 'center',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    headText: { fontSize: 11 },
    headFloat: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
    // Until its width is known, the name sits in the middle of its columns, as before.
    headWhole: { left: 0, right: 0, alignItems: 'center' },
    cell: { height: 26, justifyContent: 'center', alignItems: 'center' },
    labelCell: { alignItems: 'flex-start' },
    subRow: { flexDirection: 'row', alignItems: 'stretch' },
    subCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    subLine: { borderLeftWidth: 1, borderLeftColor: colors.line1 },
    rowLine: { borderTopWidth: 1, borderTopColor: colors.line1 },
    value: { fontFamily: fontFamilies.semiBold },
    struck: { textDecorationLine: 'line-through', fontFamily: fontFamilies.regular },
  });
