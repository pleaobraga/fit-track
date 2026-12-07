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

import { setLabel } from '@/domain/workouts/progress';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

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

type Props = {
  /** The sets in order; a set's name ("Aquec. 1", "Trab. 2") is worked out from the kinds. */
  items: PlateBarItem[];
  testID: string;
};

type Cell = { text: string; strong: boolean };

function cellsOf(item: PlateBarItem): [Cell, Cell] {
  const { today } = item;
  if (today === null || today === undefined || today === 'now') {
    return [
      { text: DASH, strong: false },
      { text: DASH, strong: false },
    ];
  }
  const load = loadText(today);
  const second = measureText(today, item.measure);
  return [
    load === null ? { text: DASH, strong: false } : { text: load, strong: true },
    second === null ? { text: DASH, strong: false } : { text: second, strong: true },
  ];
}

/** How many sets lie beyond each edge of the window, counting a set cut by the edge as beyond. */
function hiddenCounts(offset: number, viewport: number, column: number, count: number) {
  if (viewport <= 0 || column * count <= viewport + 0.5) return { left: 0, right: 0 };
  const left = Math.max(0, Math.ceil((offset - 0.5) / column));
  const right = Math.max(0, count - Math.floor((offset + viewport + 0.5) / column));
  return { left, right };
}

/**
 * The loads of an exercise's sets as one table (mockups 182 · C and 183): a column per set with its
 * dumbbell, its name, its load and its reps (or time) glued under it, the row names fixed on the
 * left. The columns share the width while each keeps `MIN_COLUMN_WIDTH`; past that the table
 * scrolls sideways, keeps the set of the turn in view and says how many sets are beyond each edge.
 */
export function LoadsTable({ items, testID }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [viewport, setViewport] = useState(0);
  const [offset, setOffset] = useState(0);
  const count = items.length;
  const fits = viewport > 0 && count * MIN_COLUMN_WIDTH <= viewport;
  const column = viewport > 0 && fits ? viewport / count : MIN_COLUMN_WIDTH;
  const hidden = hiddenCounts(offset, viewport, column, count);
  const allTimed = count > 0 && items.every((item) => item.measure === 'time');
  const currentIndex = items.findIndex((item) => item.current);

  // The set of the turn in the middle of the window, when the table scrolls.
  useEffect(() => {
    if (viewport <= 0 || fits || currentIndex < 0) return;
    const max = count * column - viewport;
    const x = Math.min(max, Math.max(0, currentIndex * column - (viewport - column) / 2));
    scrollRef.current?.scrollTo({ x, animated: false });
  }, [viewport, fits, currentIndex, count, column]);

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
            const [load, second] = cellsOf(item);
            const label = item.label ?? setLabel(items, index);
            const status = item.state === 'done' ? 'feita' : item.current ? 'da vez' : 'a fazer';
            return (
              <View
                key={item.key}
                testID={`${testID}-item-${item.key}`}
                accessible
                accessibilityLabel={`${label}, ${status}`}
                accessibilityState={{ selected: item.current }}
                style={[styles.column, { width: column }]}
              >
                <View style={styles.head}>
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
                    {label}
                  </AppText>
                </View>
                {[load, second].map((cell, row) => (
                  <View key={row} style={[styles.cell, styles.line]}>
                    <AppText
                      variant="caption"
                      color={cell.strong ? colors.text : colors.textFaint}
                      style={cell.strong ? styles.value : undefined}
                    >
                      {cell.text}
                    </AppText>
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
    cell: { height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
    line: { borderTopWidth: 1, borderTopColor: colors.line1 },
    rowName: { fontSize: 11, lineHeight: 15 },
    setName: { fontSize: 10.5, lineHeight: 14 },
    strong: { fontFamily: fontFamilies.semiBold },
    value: { fontFamily: fontFamilies.semiBold, fontSize: 14.5, lineHeight: 20 },
  });
