import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { formatLoad } from '@/domain/load';
import { formatTableTime, type Measure } from '@/domain/measure';
import type { LastValues } from '@/domain/workouts/prefill';
import type { SetKind } from '@/domain/workouts/types';
import { colors, fontFamilies, radius } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { Plate } from './Plate';
import { barLayout, hiddenCounts, offsetToCenter, restingOffsets } from './plateBarLayout';

export type PlateValues = {
  loadGrams: number | null;
  reps: number | null;
  seconds: number | null;
};

export type PlateBarItem = {
  key: string;
  kind: SetKind;
  state: 'done' | 'pending' | 'add'; // 'add' is the dashed plate that offers one more set
  current: boolean;
  measure: Measure; // what the set is measured by: heads its table with "reps" or "tempo"
  label?: string; // "aquec. 4"; "série" under the dashed plate
  today?: PlateValues | 'now' | null; // 'now' marks the current set: "hoje" header in the kind's colour
  last?: LastValues | 'none'; // 'none': no equivalent set last time, dashes in that column
};

type Size = 'large' | 'small';
type Hidden = { left: number; right: number };
const NOTHING_HIDDEN: Hidden = { left: 0, right: 0 };

type Props = {
  items: PlateBarItem[];
  size: Size;
  /** "26/11": the comparison table (last time | hoje). Without it, the plain table (carga | reps). */
  lastLabel?: string;
  /** The header of the open workout's column in the comparison table. Default "hoje". */
  todayLabel?: string;
  onPressItem?: (key: string) => void;
  testID?: string;
};

const DASH = '–';
const LABEL_HEIGHT = 16;
const TABLE_GAP = 4;
// The widths of one set's column; the same in both table formats.
const COLUMN_WIDTH: Record<Size, number> = { large: 78, small: 64 };
const SLOT_HEIGHT: Record<Size, number> = { large: 46, small: 32 };
const HEADER_HEIGHT: Record<Size, number> = { large: 17, small: 15 };
const ROW_HEIGHT: Record<Size, number> = { large: 19, small: 18 };
const ROW_LABELS_WIDTH = 36;
const MARK_HEIGHT = 24;

function kindColor(kind: SetKind): string {
  return kind === 'warmup' ? colors.warmup : colors.accent;
}

type Cell = { text: string; color: string; strong: boolean };

function valueCell(text: string | null, color: string, strong: boolean): Cell {
  return text === null
    ? { text: DASH, color: colors.textFaint, strong: false }
    : { text, color, strong };
}

const loadText = (values: PlateValues) =>
  values.loadGrams === null ? null : formatLoad(values.loadGrams);
/** The second value of a set: its repetitions, or its time with the unit ("50 s", "1:10"). */
function measureText(values: PlateValues, measure: Measure): string | null {
  if (measure === 'time') return values.seconds === null ? null : formatTableTime(values.seconds);
  return values.reps === null ? null : String(values.reps);
}

/** Today's two cells. A set still to do is empty in the plain small table and dashed elsewhere. */
function todayCells(item: PlateBarItem, size: Size, plain: boolean): [Cell, Cell] {
  const { today } = item;
  if (today !== null && today !== undefined && today !== 'now') {
    return [
      valueCell(loadText(today), colors.text, true),
      valueCell(measureText(today, item.measure), colors.reps, true),
    ];
  }
  const blank = today !== 'now' && plain && size === 'small';
  const cell: Cell = { text: blank ? '' : DASH, color: colors.textFaint, strong: false };
  return [cell, cell];
}

function lastCells(item: PlateBarItem): [Cell, Cell] {
  const { last } = item;
  if (last === undefined || last === 'none') {
    const dash = valueCell(null, colors.textFaint, false);
    return [dash, dash];
  }
  // Time is compared only with time, and repetitions with repetitions: otherwise, a dash.
  const comparable = last.measure === item.measure;
  return [
    valueCell(loadText(last), colors.textMuted, false),
    valueCell(comparable ? measureText(last, last.measure) : null, colors.textMuted, false),
  ];
}

const measureName = (measure: Measure) => (measure === 'time' ? 'tempo' : 'reps');

type CellViewProps = { cell: Cell; size: Size };

function CellView({ cell, size }: CellViewProps) {
  return (
    <View style={[styles.cell, { height: ROW_HEIGHT[size] }]}>
      <AppText
        variant="caption"
        color={cell.color}
        style={[styles.value, cell.strong && styles.strong]}
      >
        {cell.text}
      </AppText>
    </View>
  );
}

type HeaderCellProps = { text: string; color: string; strong: boolean; size: Size };

function HeaderCell({ text, color, strong, size }: HeaderCellProps) {
  return (
    <View style={[styles.cell, styles.headerCell, { height: HEADER_HEIGHT[size] }]}>
      <AppText variant="caption" color={color} style={[styles.header, strong && styles.strong]}>
        {text}
      </AppText>
    </View>
  );
}

type TableProps = {
  item: PlateBarItem;
  size: Size;
  lastLabel?: string;
  todayLabel: string;
  closesRow: boolean;
};

function Table({ item, size, lastLabel, todayLabel, closesRow }: TableProps) {
  const now = item.today === 'now';
  const headerColor = now ? kindColor(item.kind) : colors.textSecondary;
  const comparison = lastLabel !== undefined;
  const today = todayCells(item, size, !comparison);
  const last = lastCells(item);
  return (
    <View style={[styles.table, closesRow && styles.tableEnd, item.current && styles.tableCurrent]}>
      <View style={styles.tableRow}>
        {comparison ? (
          <>
            <HeaderCell text={lastLabel} color={colors.textFaint} strong={false} size={size} />
            <HeaderCell text={todayLabel} color={headerColor} strong={now} size={size} />
          </>
        ) : (
          <>
            <HeaderCell text="carga" color={headerColor} strong={now} size={size} />
            <HeaderCell
              text={measureName(item.measure)}
              color={headerColor}
              strong={now}
              size={size}
            />
          </>
        )}
      </View>
      {comparison ? (
        <>
          <View style={styles.tableRow}>
            <CellView cell={last[0]} size={size} />
            <CellView cell={today[0]} size={size} />
          </View>
          <View style={styles.tableRow}>
            <CellView cell={last[1]} size={size} />
            <CellView cell={today[1]} size={size} />
          </View>
        </>
      ) : (
        <View style={styles.tableRow}>
          <CellView cell={today[0]} size={size} />
          <CellView cell={today[1]} size={size} />
        </View>
      )}
    </View>
  );
}

function accessibilityLabelOf(item: PlateBarItem): string {
  if (item.state === 'add') return 'Acrescentar série';
  const status = item.state === 'done' ? 'feita' : item.current ? 'da vez' : 'a fazer';
  return item.label ? `${item.label}, ${status}` : status;
}

type ColumnProps = {
  item: PlateBarItem;
  size: Size;
  lastLabel?: string;
  todayLabel: string;
  closesRow: boolean;
  onPress?: () => void;
  testID: string;
};

function Column({ item, size, lastLabel, todayLabel, closesRow, onPress, testID }: ColumnProps) {
  const color = kindColor(item.kind);
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabelOf(item)}
      accessibilityState={{ selected: item.current }}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.column, { width: COLUMN_WIDTH[size], minHeight: SLOT_HEIGHT[size] }]}
    >
      <View style={[styles.slot, { height: SLOT_HEIGHT[size] }]}>
        <Plate kind={item.kind} state={item.state} current={item.current} size={size} />
      </View>
      <View style={styles.labelRow}>
        {item.label ? (
          <AppText
            variant="caption"
            color={item.state === 'add' ? colors.textFaint : color}
            style={[styles.label, item.current && styles.strong]}
            numberOfLines={1}
          >
            {item.label}
          </AppText>
        ) : null}
      </View>
      {item.state === 'add' ? null : (
        <Table
          item={item}
          size={size}
          lastLabel={lastLabel}
          todayLabel={todayLabel}
          closesRow={closesRow}
        />
      )}
    </Pressable>
  );
}

/** The labels of the two rows, fixed at the left of the comparison table. */
function RowLabels({ size, second, testID }: { size: Size; second: string; testID: string }) {
  const top = SLOT_HEIGHT[size] + LABEL_HEIGHT + TABLE_GAP;
  return (
    <View testID={testID} style={[styles.rowLabels, { paddingTop: top }]}>
      <View style={{ height: HEADER_HEIGHT[size] }} />
      {['carga', second].map((text) => (
        <View key={text} style={[styles.rowLabel, { height: ROW_HEIGHT[size] }]}>
          <AppText variant="caption" color={colors.textFaint} style={styles.rowLabelText}>
            {text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

type EdgeMarkProps = {
  text: string;
  side: 'left' | 'right';
  width: number;
  markTop: number;
  testID: string;
};

/**
 * The strip at one end of a scrolling row, where the next set shows faded: it says how many sets
 * are beyond. It covers only that strip, so the sets in view stay clear to see and to press.
 */
function EdgeMark({ text, side, width, markTop, testID }: EdgeMarkProps) {
  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[styles.edge, { width, [side]: 0, paddingTop: markTop }]}
    >
      <View style={styles.fade} />
      <View style={styles.mark}>
        <AppText variant="caption" color={colors.textSecondary} style={styles.markText}>
          {text}
        </AppText>
      </View>
    </View>
  );
}

/**
 * The sets of an exercise as a row of dumbbells with a small table under each. It scrolls sideways,
 * keeps the current set in the middle, and says how many sets are hidden at each edge.
 */
export function PlateBar({
  items,
  size,
  lastLabel,
  todayLabel = 'hoje',
  onPressItem,
  testID = 'plate-bar',
}: Props) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const placedOnce = useRef(false);
  const [viewportWidth, setViewportWidth] = useState(0);
  // Where the last scroll left the bar; until it scrolls, the bar is where it put itself. What is
  // hidden is worked out from this on every draw, so it follows the number of sets too.
  const [scrolledTo, setScrolledTo] = useState<number | null>(null);
  const itemWidth = COLUMN_WIDTH[size];
  const count = items.length;
  const currentIndex = items.findIndex((item) => item.current);
  const comparison = lastLabel !== undefined;

  const measures = useMemo(
    () => ({ viewportWidth, itemWidth, count }),
    [viewportWidth, itemWidth, count],
  );
  // The row rests at the first set, with a set's edge right after the left strip, or at the last.
  const { gutter } = barLayout(measures);
  const snapOffsets = useMemo(() => restingOffsets(measures), [measures]);
  const centeredOffset =
    viewportWidth > 0 && currentIndex >= 0
      ? offsetToCenter({ index: currentIndex, ...measures })
      : 0;
  const hidden: Hidden =
    viewportWidth <= 0
      ? NOTHING_HIDDEN
      : hiddenCounts({ offsetX: scrolledTo ?? centeredOffset, ...measures });

  const onLayout = (event: LayoutChangeEvent) => setViewportWidth(event.nativeEvent.layout.width);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setScrolledTo(event.nativeEvent.contentOffset.x);

  // Put the current set in the middle: at once the first time, with a slide after that.
  useEffect(() => {
    if (viewportWidth <= 0 || currentIndex < 0) return;
    const x = offsetToCenter({ index: currentIndex, viewportWidth, itemWidth, count });
    scrollRef.current?.scrollTo({ x, animated: placedOnce.current });
    placedOnce.current = true;
  }, [currentIndex, viewportWidth, itemWidth, count]);

  const lastTableIndex = items.reduce(
    (last, item, index) => (item.state === 'add' ? last : index),
    -1,
  );
  // "tempo" only when every set of the row is timed; a mixed row keeps "reps", and its times carry
  // their unit.
  const tableItems = items.filter((item) => item.state !== 'add');
  const allTimed = tableItems.length > 0 && tableItems.every((item) => item.measure === 'time');
  const markTop = (SLOT_HEIGHT[size] - MARK_HEIGHT) / 2;

  return (
    <View testID={testID} style={styles.bar}>
      {comparison ? (
        <RowLabels
          size={size}
          second={measureName(allTimed ? 'time' : 'reps')}
          testID={`${testID}-row-labels`}
        />
      ) : null}
      <View style={styles.viewport}>
        <ScrollView
          ref={scrollRef}
          testID={`${testID}-scroll`}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToOffsets={snapOffsets}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onLayout={onLayout}
          onScroll={onScroll}
        >
          {items.map((item, index) => (
            <Column
              key={item.key}
              testID={`${testID}-item-${item.key}`}
              item={item}
              size={size}
              lastLabel={lastLabel}
              todayLabel={todayLabel}
              closesRow={index === lastTableIndex}
              onPress={onPressItem ? () => onPressItem(item.key) : undefined}
            />
          ))}
        </ScrollView>
        {hidden.left > 0 ? (
          <EdgeMark
            testID={`${testID}-edge-left`}
            text={`‹ ${hidden.left}`}
            side="left"
            width={gutter}
            markTop={markTop}
          />
        ) : null}
        {hidden.right > 0 ? (
          <EdgeMark
            testID={`${testID}-edge-right`}
            text={`${hidden.right} ›`}
            side="right"
            width={gutter}
            markTop={markTop}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row' },
  viewport: { flex: 1 },
  column: { alignItems: 'stretch' },
  slot: { alignItems: 'center', justifyContent: 'center' },
  labelRow: { height: LABEL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, lineHeight: LABEL_HEIGHT, textAlign: 'center' },
  strong: { fontFamily: fontFamilies.semiBold },
  table: {
    marginTop: TABLE_GAP,
    borderLeftWidth: 1,
    borderLeftColor: colors.line1,
  },
  tableEnd: { borderRightWidth: 1, borderRightColor: colors.line1 },
  tableCurrent: { backgroundColor: colors.surface0 },
  tableRow: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerCell: { borderBottomWidth: 1, borderBottomColor: colors.line1 },
  header: { fontSize: 10, lineHeight: 14 },
  value: { fontSize: 11.5, lineHeight: 18 },
  rowLabels: { width: ROW_LABELS_WIDTH },
  rowLabel: { justifyContent: 'center' },
  rowLabelText: { fontSize: 10.5, lineHeight: 16 },
  edge: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center' },
  // The next set seen through a veil of the screen's own colour.
  fade: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
  mark: {
    height: MARK_HEIGHT,
    minWidth: MARK_HEIGHT,
    paddingHorizontal: 5,
    borderRadius: radius.full,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { fontSize: 11, lineHeight: 15 },
});
