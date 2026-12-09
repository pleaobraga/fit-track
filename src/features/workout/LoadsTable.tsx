import { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { extraCells, setTitle, subColumns } from '@/domain/techniques/columns';
import { setLabel } from '@/domain/workouts/progress';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { headLeft, hiddenHeads } from './loadsTableLayout';
import { Plate } from './Plate';
import {
  EdgeMark,
  kindColor,
  loadText,
  measureName,
  measureText,
  type PlateBarItem,
} from './PlateBar';

/** The narrowest a set's column gets; past that the table scrolls sideways. */
export const MIN_COLUMN_WIDTH = 48;
const LABELS_WIDTH = 46;
const HEAD_HEIGHT = 50;
const ROW_HEIGHT = 26;
const EDGE_WIDTH = 26;
const MARK_HEIGHT = 24;
const DASH = '–';
/** The width of a small dumbbell: a set with less than this in view has its head out of view. */
const PLATE_WIDTH = 26;

type Props = {
  /** The sets in order; a set's name ("Aquec. 1", "Trab. 2") is worked out from the kinds. */
  items: PlateBarItem[];
  testID: string;
};

type Cell = { text: string; strong: boolean; extra?: boolean };
type Column = [Cell, Cell];

const EMPTY: Column = [
  { text: DASH, strong: false },
  { text: DASH, strong: false },
];

function cellsOf(item: PlateBarItem): Column {
  const { today } = item;
  if (today === null || today === undefined || today === 'now') return EMPTY;
  const load = loadText(today);
  const second = measureText(today, item.measure);
  return [
    load === null ? { text: DASH, strong: false } : { text: load, strong: true },
    second === null ? { text: DASH, strong: false } : { text: second, strong: true },
  ];
}

/**
 * The columns of a set (mockup 233 · opção 1), after `subColumns`: one for a plain set; with a
 * technique, one per part (its load and repetitions, a dash while not done) and one per extra.
 */
export function columnsOf(item: PlateBarItem): Column[] {
  const technique = item.technique ?? null;
  const subs = subColumns(technique);
  if (subs.length === 0) return [cellsOf(item)];
  const values = typeof item.today === 'object' && item.today !== null ? item.today : null;
  const loadType = values?.loadType ?? item.nowValues?.loadType;
  const parts = technique?.parts?.items ?? [];
  return subs.map((sub): Column => {
    if (sub.kind === 'extra') {
      const cells = extraCells(sub.extra, sub.extra.amount);
      return [
        { text: cells.name, strong: false, extra: true },
        { text: cells.amount ?? DASH, strong: false, extra: cells.amount !== null },
      ];
    }
    const part = parts[sub.index];
    if (part === undefined) return cellsOf(item);
    if (part.completedAt === null) return EMPTY;
    const load = loadText({ loadType, loadGrams: part.loadGrams, reps: null, seconds: null });
    return [
      load === null ? { text: DASH, strong: false } : { text: load, strong: true },
      part.reps === null
        ? { text: DASH, strong: false }
        : { text: String(part.reps), strong: true },
    ];
  });
}

/**
 * The loads of an exercise's sets as one table (mockups 182 · C and 183): a column per set with its
 * dumbbell, its name, its load and its reps (or time) glued under it, the row names fixed on the
 * left. The columns share the width while each keeps `MIN_COLUMN_WIDTH`; past that the table
 * scrolls sideways, keeps the set of the turn in view and says how many sets are beyond each edge.
 * A set's dumbbell and name follow the scroll inside its own columns, so a wide set shows them over
 * the part in view, and the edge marks count only the sets whose head is out of view (mockup 246).
 */
export function LoadsTable({ items, testID }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [viewport, setViewport] = useState(0);
  const [offset, setOffset] = useState(0);
  const columns = items.map(columnsOf);
  const spans = columns.map((list) => list.length);
  const count = spans.reduce((sum, span) => sum + span, 0);
  const fits = viewport > 0 && count * MIN_COLUMN_WIDTH <= viewport;
  const column = viewport > 0 && fits ? viewport / count : MIN_COLUMN_WIDTH;
  // Each set's columns in dp, for its head and the edge marks (mockup 246 · Tela 2).
  const spansDp = spans.map((span, index) => ({
    start: spans.slice(0, index).reduce((sum, value) => sum + value, 0) * column,
    width: span * column,
  }));
  const hidden = hiddenHeads(fits ? 0 : offset, viewport, spansDp, PLATE_WIDTH);
  // The natural width of each set's head (dumbbell and name), by key.
  const [headWidths, setHeadWidths] = useState<Record<string, number>>({});
  const currentStart = spans
    .slice(
      0,
      Math.max(
        0,
        items.findIndex((item) => item.current),
      ),
    )
    .reduce((sum, span) => sum + span, 0);
  const allTimed = count > 0 && items.every((item) => item.measure === 'time');
  const currentIndex = items.findIndex((item) => item.current);

  // The set of the turn in the middle of the window, when the table scrolls.
  useEffect(() => {
    if (viewport <= 0 || fits || currentIndex < 0) return;
    const width = (spans[currentIndex] ?? 1) * column;
    const max = count * column - viewport;
    const x = Math.min(max, Math.max(0, currentStart * column - (viewport - width) / 2));
    scrollRef.current?.scrollTo({ x, animated: false });
    // `spans` is new each render; its content is in `count` and `currentStart`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewport, fits, currentIndex, currentStart, count, column]);

  const onLayout = (event: LayoutChangeEvent) => setViewport(event.nativeEvent.layout.width);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setOffset(event.nativeEvent.contentOffset.x);
  const markTop = (HEAD_HEIGHT - MARK_HEIGHT) / 2;

  return (
    <View testID={testID} style={styles.table}>
      <View style={styles.labels}>
        <View style={styles.head} />
        {['carga', measureName(allTimed ? 'time' : 'reps')].map((text) => (
          <View key={text} style={[styles.cell, styles.line]}>
            <AppText variant="caption" color={colors.textMuted} style={styles.rowName}>
              {text}
            </AppText>
          </View>
        ))}
      </View>
      <View testID={`${testID}-viewport`} style={styles.viewport} onLayout={onLayout}>
        <ScrollView
          ref={scrollRef}
          testID={`${testID}-scroll`}
          horizontal
          scrollEnabled={!fits}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
        >
          {items.map((item, index) => {
            const color = kindColor(item.kind, colors);
            const cells = columns[index] ?? [EMPTY];
            const label = item.label ?? setLabel(items, index);
            const status = item.state === 'done' ? 'feita' : item.current ? 'da vez' : 'a fazer';
            return (
              <View
                key={item.key}
                testID={`${testID}-item-${item.key}`}
                accessible
                accessibilityLabel={`${label}, ${status}`}
                accessibilityState={{ selected: item.current }}
                style={[styles.column, { width: column * cells.length }]}
              >
                <View style={styles.headRoom}>
                  <View
                    testID={`${testID}-item-${item.key}-head`}
                    style={[
                      styles.head,
                      styles.headFloat,
                      headWidths[item.key] === undefined
                        ? styles.headWhole
                        : {
                            left: headLeft({
                              ...spansDp[index]!,
                              headWidth: headWidths[item.key]!,
                              offset: fits ? 0 : offset,
                              viewport,
                              // The name keeps clear of the marks' faded edges.
                              insetLeft: hidden.left > 0 ? EDGE_WIDTH : 0,
                              insetRight: hidden.right > 0 ? EDGE_WIDTH : 0,
                            }),
                          },
                    ]}
                  >
                    <View
                      testID={`${testID}-item-${item.key}-head-content`}
                      style={styles.headContent}
                      onLayout={(event) => {
                        const width = event.nativeEvent.layout.width;
                        setHeadWidths((known) =>
                          known[item.key] === width ? known : { ...known, [item.key]: width },
                        );
                      }}
                    >
                      <Plate
                        testID={`${testID}-item-${item.key}-plate`}
                        kind={item.kind}
                        state={item.state === 'add' ? 'pending' : item.state}
                        current={item.current}
                        size="small"
                      />
                      <AppText
                        variant="caption"
                        color={color}
                        numberOfLines={1}
                        style={[styles.setName, item.current && styles.strong]}
                      >
                        {setTitle(label, item.technique)}
                      </AppText>
                    </View>
                  </View>
                </View>
                {[0, 1].map((row) => (
                  <View key={row} style={[styles.cell, styles.line, styles.subRow]}>
                    {cells.map((cell, sub) => (
                      <View
                        key={sub}
                        testID={`${testID}-item-${item.key}-cell-${row}-${sub}`}
                        style={[styles.subCell, sub > 0 && styles.subLine]}
                      >
                        <AppText
                          variant="caption"
                          numberOfLines={1}
                          color={
                            cell[row]!.extra
                              ? colors.workSet
                              : cell[row]!.strong
                                ? colors.text
                                : colors.textFaint
                          }
                          style={cell[row]!.strong ? styles.value : undefined}
                        >
                          {cell[row]!.text}
                        </AppText>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            );
          })}
        </ScrollView>
        {hidden.left > 0 ? (
          <EdgeMark
            testID={`${testID}-edge-left`}
            text={`‹ ${hidden.left}`}
            side="left"
            width={EDGE_WIDTH}
            markTop={markTop}
          />
        ) : null}
        {hidden.right > 0 ? (
          <EdgeMark
            testID={`${testID}-edge-right`}
            text={`${hidden.right} ›`}
            side="right"
            width={EDGE_WIDTH}
            markTop={markTop}
          />
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    table: {
      flexDirection: 'row',
      borderWidth: 1,
      borderColor: colors.line1,
      borderRadius: radius.md,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    labels: { width: LABELS_WIDTH, backgroundColor: colors.surface0 },
    viewport: { flex: 1 },
    column: { borderLeftWidth: 1, borderLeftColor: colors.line1 },
    head: { height: HEAD_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 2 },
    headRoom: { height: HEAD_HEIGHT },
    headFloat: { position: 'absolute', top: 0 },
    // Until its width is known, the head sits in the middle of its columns, as before.
    headWhole: { left: 0, right: 0 },
    headContent: { alignItems: 'center', gap: 2 },
    cell: { height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
    line: { borderTopWidth: 1, borderTopColor: colors.line1 },
    subRow: { flexDirection: 'row', alignItems: 'stretch' },
    subCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    subLine: { borderLeftWidth: 1, borderLeftColor: colors.line1 },
    rowName: { fontSize: 11, lineHeight: 15 },
    setName: { fontSize: 10.5, lineHeight: 14 },
    strong: { fontFamily: fontFamilies.semiBold },
    value: { fontFamily: fontFamilies.semiBold, fontSize: 14.5, lineHeight: 20 },
  });
