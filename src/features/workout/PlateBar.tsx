import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type HostInstance,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { formatLoad } from '@/domain/load';
import { workLoadGrams, type LoadType } from '@/domain/loadType';
import { formatSetTime, type Measure } from '@/domain/measure';
import type { Technique } from '@/domain/techniques/types';
import type { LastValues } from '@/domain/workouts/prefill';
import type { SetKind } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { Plate } from './Plate';
import { barLayout, hiddenCounts, offsetToCenter, restingOffsets } from './plateBarLayout';

export type PlateValues = {
  /** How `loadGrams` was recorded; the table always shows the total. Absent: 'total'. */
  loadType?: LoadType;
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
  label?: string; // "Aquec. 4"; "série" under the dashed plate
  today?: PlateValues | 'now' | null; // 'now' marks the current set: "hoje" header in the kind's colour
  /** A set in parts under way (mockup 234): the current part's load and the repetitions done so far. */
  nowValues?: PlateValues;
  /** Its technique: the loads table gives each part and each extra a narrow column (mockup 233). */
  technique?: Technique | null;
  last?: LastValues | 'none'; // 'none': no equivalent set last time, dashes in that column
  removable?: boolean; // a stored set of an exercise with more than one set
};

/** Where a plate is in the window: what the X of the held plate is placed by. */
export type PlateAnchor = { x: number; y: number; width: number };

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
  /** The plate showing its X: the others fade, the tables give way to the line that explains the gesture. */
  armedKey?: string;
  /** A long press on a removable plate: called at once with null, then again with where the plate is. */
  onLongPressItem?: (key: string, anchor: PlateAnchor | null) => void;
  /** The "Remover série" accessibility action of a removable plate. */
  onRemoveItem?: (key: string) => void;
  /**
   * The plate that shows a standing X at the corner of its card: the done set open to be corrected
   * (mockup 242 · Tela 2). A tap on the X calls `onPressRemove`.
   */
  removeKey?: string;
  onPressRemove?: (key: string) => void;
  /** Each set in its own rounded mini-card (the set screen, mockup 141 · Option 1). */
  cards?: boolean;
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
const FADED_OPACITY = 0.28;
// The standing X of a plate (mockup 242), the same as the X of a held plate: 26 dp with a ring of
// the screen's colour, 10 dp above the card and 4 dp in from its right edge; touch reaches 48 dp.
const X_SIZE = 26;
const X_RING = 3;
const X_RISE = 10;
const X_HIT_SLOP = { top: 11, bottom: 11, left: 11, right: 11 } as const;
const HINT_GAP = 10;
// A mini-card: 2 dp in from each side of the 78 dp step, a 1 dp border and 4 dp of room inside.
const CARD_MARGIN = 2;
const CARD_INSET = 5;
const CARD_TABLE_GAP = 2;
const REMOVE_ACTION = 'remove';
const REMOVE_ACTIONS = [{ name: REMOVE_ACTION, label: 'Remover série' }];

export function kindColor(kind: SetKind, colors: ColorPalette): string {
  return kind === 'warmup' ? colors.warmupSet : colors.workSet;
}

type Cell = { text: string; color: string; strong: boolean };

function valueCell(
  text: string | null,
  color: string,
  strong: boolean,
  colors: ColorPalette,
): Cell {
  return text === null
    ? { text: DASH, color: colors.textFaint, strong: false }
    : { text, color, strong };
}

/** The load row of the table: always the total, so a set recorded per side shows double. */
export const loadText = (values: PlateValues) =>
  values.loadGrams === null
    ? null
    : formatLoad(workLoadGrams(values.loadGrams, values.loadType ?? 'total'));
/** The second value of a set: its repetitions, or its time as the clock ("0:50", "1:10"; no unit). */
export function measureText(values: PlateValues, measure: Measure): string | null {
  if (measure === 'time') return values.seconds === null ? null : formatSetTime(values.seconds);
  return values.reps === null ? null : String(values.reps);
}

/** Today's two cells. A set still to do is empty in the plain small table and dashed elsewhere. */
function todayCells(
  item: PlateBarItem,
  size: Size,
  plain: boolean,
  colors: ColorPalette,
): [Cell, Cell] {
  const { today } = item;
  const shown = today === 'now' ? item.nowValues : today;
  if (shown !== null && shown !== undefined) {
    return [
      valueCell(loadText(shown), colors.text, true, colors),
      valueCell(measureText(shown, item.measure), colors.reps, true, colors),
    ];
  }
  const blank = today !== 'now' && plain && size === 'small';
  const cell: Cell = { text: blank ? '' : DASH, color: colors.textFaint, strong: false };
  return [cell, cell];
}

function lastCells(item: PlateBarItem, colors: ColorPalette): [Cell, Cell] {
  const { last } = item;
  if (last === undefined || last === 'none') {
    const dash = valueCell(null, colors.textFaint, false, colors);
    return [dash, dash];
  }
  // Time is compared only with time, and repetitions with repetitions: otherwise, a dash.
  const comparable = last.measure === item.measure;
  return [
    valueCell(loadText(last), colors.textMuted, false, colors),
    valueCell(comparable ? measureText(last, last.measure) : null, colors.textMuted, false, colors),
  ];
}

export const measureName = (measure: Measure) => (measure === 'time' ? 'tempo' : 'reps');

type CellViewProps = { cell: Cell; size: Size };

function CellView({ cell, size }: CellViewProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      testID="plate-bar-cell"
      style={[styles.cell, styles.valueCell, { height: ROW_HEIGHT[size] }]}
    >
      {/* Two big loads side by side keep 8 dp apart and shrink to fit (mockup 221). */}
      <AppText
        variant="caption"
        color={cell.color}
        numberOfLines={1}
        fit
        style={[styles.value, cell.strong && styles.strong]}
      >
        {cell.text}
      </AppText>
    </View>
  );
}

type HeaderCellProps = { text: string; color: string; strong: boolean; size: Size };

function HeaderCell({ text, color, strong, size }: HeaderCellProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      testID="plate-bar-header-cell"
      style={[styles.cell, styles.headerCell, { height: HEADER_HEIGHT[size] }]}
    >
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
  /** Inside a mini-card: no sheet lines around it, only the line under the header. */
  card: boolean;
};

function Table({ item, size, lastLabel, todayLabel, closesRow, card }: TableProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const now = item.today === 'now';
  const headerColor = now ? kindColor(item.kind, colors) : colors.textSecondary;
  const comparison = lastLabel !== undefined;
  const today = todayCells(item, size, !comparison, colors);
  const last = lastCells(item, colors);
  return (
    <View
      style={
        card
          ? styles.cardTable
          : [styles.table, closesRow && styles.tableEnd, item.current && styles.tableCurrent]
      }
    >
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
  /** Some plate is armed: this one is held, or fades; none of them has a table. */
  arming: 'held' | 'faded' | null;
  onPress?: () => void;
  /** Not called `onLongPress`: a test firing a long press would find it on this component. */
  onHold?: (anchor: PlateAnchor | null) => void;
  onRemove?: () => void;
  /** Draws the X at the corner of the card; a tap on it removes the set. */
  onPressX?: () => void;
  card: boolean;
  testID: string;
};

function Column({
  item,
  size,
  lastLabel,
  todayLabel,
  closesRow,
  arming,
  onPress,
  onHold,
  onRemove,
  onPressX,
  card,
  testID,
}: ColumnProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const color = kindColor(item.kind, colors);
  const plateRef = useRef<HostInstance>(null);
  const removable = item.removable === true;
  // At once, so the X can show; again, with where the plate is, once the window has measured it.
  const hold = () => {
    onHold?.(null);
    plateRef.current?.measureInWindow((x, y, width) => onHold?.({ x, y, width }));
  };
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabelOf(item)}
      accessibilityState={{ selected: item.current }}
      accessibilityActions={removable && onRemove ? REMOVE_ACTIONS : undefined}
      onAccessibilityAction={
        removable && onRemove
          ? (event: AccessibilityActionEvent) => {
              if (event.nativeEvent.actionName === REMOVE_ACTION) onRemove();
            }
          : undefined
      }
      disabled={!onPress}
      onPress={onPress}
      onLongPress={removable && onHold ? hold : undefined}
      style={[
        styles.column,
        { width: COLUMN_WIDTH[size], minHeight: SLOT_HEIGHT[size] },
        arming === 'faded' && { opacity: FADED_OPACITY },
      ]}
    >
      <ColumnBody
        card={card ? (item.state === 'add' ? 'inset' : 'card') : 'none'}
        current={item.current}
        color={color}
        testID={`${testID}-card`}
      >
        <View style={[styles.slot, { height: SLOT_HEIGHT[size] }]}>
          <View ref={plateRef} collapsable={false}>
            <Plate
              testID={`${testID}-plate`}
              kind={item.kind}
              state={item.state}
              current={item.current}
              size={size}
              held={arming === 'held'}
            />
          </View>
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
        {item.state === 'add' || arming !== null ? null : (
          <Table
            item={item}
            size={size}
            lastLabel={lastLabel}
            todayLabel={todayLabel}
            closesRow={closesRow}
            card={card}
          />
        )}
      </ColumnBody>
      {onPressX ? (
        <Pressable
          testID={`${testID}-remove`}
          accessibilityRole="button"
          accessibilityLabel={`Remover ${item.label ?? 'série'}`}
          hitSlop={X_HIT_SLOP}
          onPress={onPressX}
          style={({ pressed }) => [styles.x, pressed && styles.xPressed]}
        >
          <Icon name="close" size={15} color={colors.background} testID={`${testID}-remove-icon`} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

type ColumnBodyProps = {
  /** `inset`: no card, but lined up with the cards beside it (the dashed plate). */
  card: 'card' | 'inset' | 'none';
  current: boolean;
  /** The colour of the set's kind: the border of the current set's card. */
  color: string;
  testID: string;
  children: ReactNode;
};

/** The mini-card around a set, or nothing around it. */
function ColumnBody({ card, current, color, testID, children }: ColumnBodyProps) {
  const styles = useThemedStyles(createStyles);
  if (card === 'none') return <>{children}</>;
  if (card === 'inset') return <View style={styles.cardInset}>{children}</View>;
  return (
    <View
      testID={testID}
      style={[styles.card, current && [styles.cardCurrent, { borderColor: color }]]}
    >
      {children}
    </View>
  );
}

/** The labels of the two rows, fixed at the left of the comparison table. */
function RowLabels({
  size,
  second,
  card,
  testID,
}: {
  size: Size;
  second: string;
  card: boolean;
  testID: string;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const top = card
    ? CARD_INSET + SLOT_HEIGHT[size] + LABEL_HEIGHT + CARD_TABLE_GAP
    : SLOT_HEIGHT[size] + LABEL_HEIGHT + TABLE_GAP;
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
export function EdgeMark({ text, side, width, markTop, testID }: EdgeMarkProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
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
  armedKey,
  onLongPressItem,
  onRemoveItem,
  removeKey,
  onPressRemove,
  cards = false,
  testID = 'plate-bar',
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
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
  const markTop = (SLOT_HEIGHT[size] - MARK_HEIGHT) / 2 + (cards ? CARD_INSET : 0);
  const armed = armedKey !== undefined;

  return (
    <View testID={testID}>
      <View style={styles.bar}>
        {comparison && !armed ? (
          <RowLabels
            size={size}
            second={measureName(allTimed ? 'time' : 'reps')}
            card={cards}
            testID={`${testID}-row-labels`}
          />
        ) : null}
        {/* While a plate is armed the labels give way to blank room, so no plate moves. */}
        {comparison && armed ? <View style={styles.rowLabels} /> : null}
        <View style={styles.viewport}>
          <ScrollView
            ref={scrollRef}
            testID={`${testID}-scroll`}
            // The X of a plate rises above the cards: the row reaches up into the gap above the
            // bar, by as much as it pads its top, so nothing moves and the X is not clipped.
            style={removeKey === undefined ? undefined : styles.scrollRaised}
            contentContainerStyle={removeKey === undefined ? undefined : styles.rowRaised}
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
                arming={!armed ? null : item.key === armedKey ? 'held' : 'faded'}
                onPress={onPressItem ? () => onPressItem(item.key) : undefined}
                onHold={onLongPressItem ? (anchor) => onLongPressItem(item.key, anchor) : undefined}
                onRemove={onRemoveItem ? () => onRemoveItem(item.key) : undefined}
                onPressX={
                  item.key === removeKey && !armed && onPressRemove
                    ? () => onPressRemove(item.key)
                    : undefined
                }
                card={cards}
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
      {armed ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.hint}>
          Toque no X para remover a série · toque fora para cancelar
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    bar: { flexDirection: 'row' },
    viewport: { flex: 1 },
    hint: { marginTop: HINT_GAP },
    column: { alignItems: 'stretch' },
    slot: { alignItems: 'center', justifyContent: 'center' },
    labelRow: { height: LABEL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
    label: { fontSize: 10.5, lineHeight: LABEL_HEIGHT, textAlign: 'center' },
    strong: { fontFamily: fontFamilies.semiBold },
    table: {
      marginTop: TABLE_GAP,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderLeftWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    tableEnd: { borderRightWidth: 1, borderRightColor: colors.line1 },
    tableCurrent: { backgroundColor: colors.surface1 },
    card: {
      marginHorizontal: CARD_MARGIN,
      paddingVertical: CARD_INSET - 1,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    cardCurrent: { backgroundColor: colors.surface1 },
    cardInset: { paddingTop: CARD_INSET },
    cardTable: { marginTop: CARD_TABLE_GAP, marginHorizontal: 4 },
    tableRow: { flexDirection: 'row' },
    cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    // Numbers keep 4 dp on each side (8 dp between two, mockup 221); headers keep the whole width.
    valueCell: { paddingHorizontal: 4 },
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
    x: {
      position: 'absolute',
      top: -X_RISE,
      right: CARD_MARGIN + 2,
      width: X_SIZE,
      height: X_SIZE,
      borderRadius: X_SIZE / 2,
      backgroundColor: colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: `0 0 0 ${X_RING}px ${colors.background}`,
    },
    xPressed: { opacity: 0.78 },
    scrollRaised: { marginTop: -(X_RISE + X_RING) },
    rowRaised: { paddingTop: X_RISE + X_RING },
  });
