import { useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { formatLoad } from '@/domain/load';
import { workLoadGrams } from '@/domain/loadType';
import { formatSetTime } from '@/domain/measure';
import type { SetsOffer } from '@/domain/routines/saveSets';
import type { SetDraft } from '@/domain/routines/types';
import { setLabel } from '@/domain/workouts/progress';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

/** The narrowest a set's column gets: six sets fit the 360 dp screen; past that the table scrolls sideways. */
const MIN_COLUMN = 42;
const LABELS_WIDTH = 56;
const DASH = '–';

type Row = { label: string; cells: { text: string; color?: string; struck?: boolean }[] };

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

function rowsOf(offer: SetsOffer, colors: ColorPalette): Row[] {
  const timed = isTimed(offer.next);
  if (offer.kind === 'sets') {
    return [
      { label: 'carga', cells: offer.next.map((set) => ({ text: load(set.loadGrams, offer) })) },
      {
        label: timed ? 'tempo' : 'reps',
        cells: offer.next.map((set) => ({ text: secondValue(set, timed) })),
      },
    ];
  }
  return [
    {
      label: 'na ficha',
      cells: offer.planned.map((set, index) => {
        const changed = set.loadGrams !== offer.next[index]?.loadGrams;
        return { text: load(set.loadGrams, offer), color: colors.textMuted, struck: changed };
      }),
    },
    {
      label: 'hoje',
      cells: offer.next.map((set, index) => {
        const changed = set.loadGrams !== offer.planned[index]?.loadGrams;
        return { text: load(set.loadGrams, offer), color: changed ? colors.accent : colors.text };
      }),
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
  const column = Math.max(MIN_COLUMN, (width - LABELS_WIDTH) / Math.max(sets.length, 1));
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
        {sets.map((set, index) => (
          <View key={index} style={[styles.column, { width: column }]}>
            <View style={styles.head}>
              <AppText
                variant="caption"
                numberOfLines={1}
                fit
                color={set.kind === 'warmup' ? colors.warmupSet : colors.workSet}
                style={styles.headText}
              >
                {setLabel(sets, index)}
              </AppText>
            </View>
            {rows.map((row, rowIndex) => {
              const cell = row.cells[index];
              return (
                <View key={row.label} style={[styles.cell, rowIndex > 0 && styles.rowLine]}>
                  <AppText
                    testID={cell?.struck ? 'old-load' : undefined}
                    variant="caption"
                    numberOfLines={1}
                    color={cell?.color ?? colors.text}
                    style={[styles.value, cell?.struck && styles.struck]}
                  >
                    {cell?.text ?? DASH}
                  </AppText>
                </View>
              );
            })}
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
    cell: { height: 26, justifyContent: 'center', alignItems: 'center' },
    labelCell: { alignItems: 'flex-start' },
    rowLine: { borderTopWidth: 1, borderTopColor: colors.line1 },
    value: { fontFamily: fontFamilies.semiBold },
    struck: { textDecorationLine: 'line-through', fontFamily: fontFamilies.regular },
  });
