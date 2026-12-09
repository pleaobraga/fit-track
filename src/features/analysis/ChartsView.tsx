import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import {
  loadTicks,
  monthLabels,
  secondsTicks,
  totalSecondsTicks,
  workTicks,
} from '@/domain/analysis/chartScale';
import {
  CHART_TITLES,
  chartMarks,
  describeChange,
  formatMax,
  formatTotal,
  positionChanges,
  spokenChange,
  spokenMax,
  spokenSetsLine,
  spokenTotal,
  type SessionSet,
  type EvolutionPoint,
} from '@/domain/analysis/evolution';
import { outsideLegend, positionChangeText } from '@/domain/analysis/position';
import { formatWorkNumber, TIMED_SETS_NOTE } from '@/domain/analysis/work';
import { formatIsoDayMonth } from '@/domain/dates';
import { MONTH_ABBREVIATIONS } from '@/domain/planning/calendar';
import { formatLoad } from '@/domain/load';
import { formatSetTime, type Measure } from '@/domain/measure';
import { placeLabel } from '@/domain/places';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';

import { BarChart } from './charts/BarChart';
import { LineChart } from './charts/LineChart';
import { LoadsTable } from '../workout/LoadsTable';
import type { PlateBarItem } from '../workout/PlateBar';
import { positionText } from './NumberBlock';
import type { Evolution } from './useEvolution';

const GRAMS_PER_KILO = 1000;
/** From this work (in kg) the scale of the bars is written in thousands, so it fits the axis column. */
const COMPACT_WORK_KILOS = 10_000;

/**
 * How the scale of the work is written, without the unit: every digit with the thousands dot
 * ("1.400") while the axis column holds it, in thousands ("12k") from ten thousand kg.
 */
export function workTickFormatter(ticks: readonly number[]): (work: number) => string {
  const compact = Math.max(0, ...ticks) >= COMPACT_WORK_KILOS * GRAMS_PER_KILO;
  if (!compact) return formatWorkNumber;
  // formatLoad reads grams: the work in kg × 1.000 is the work in thousands of kg in grams.
  return (work) => (work === 0 ? '0' : `${formatLoad(work / GRAMS_PER_KILO)}k`);
}

type Scale = { ticks: number[]; formatTick: (value: number) => string };

function maxScale(points: readonly EvolutionPoint[], measure: Measure): Scale {
  const values = points.map((point) => point.maxValue);
  return measure === 'reps'
    ? { ticks: loadTicks(values), formatTick: formatLoad }
    : { ticks: secondsTicks(values), formatTick: formatSetTime };
}

function totalScale(points: readonly EvolutionPoint[], measure: Measure): Scale {
  const values = points.map((point) => point.total);
  if (measure === 'time') return { ticks: totalSecondsTicks(values), formatTick: formatSetTime };
  const ticks = workTicks(values);
  return { ticks, formatTick: workTickFormatter(ticks) };
}

/** The legend under a chart: the mark of a workout outside the usual position, and what it means. */
function Legend({ usual, shape }: { usual: number; shape: 'dot' | 'bar' }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.legend}>
      {shape === 'dot' ? (
        <Svg width={22} height={10}>
          <Circle
            cx={11}
            cy={5}
            r={4}
            fill={colors.surface1}
            stroke={colors.text}
            strokeWidth={2}
          />
        </Svg>
      ) : (
        <View style={styles.legendBar} />
      )}
      <AppText variant="caption" color={colors.textSecondary} style={styles.legendText}>
        {outsideLegend(usual)}
      </AppText>
    </View>
  );
}

type BlockProps = {
  title: string;
  value: string;
  /** The same value in words for a screen reader (a time, not a clock). */
  spokenValue: string;
  /** The line under the value, right-aligned: how the load changed. */
  delta?: string;
  /** The same line in words for a screen reader. */
  spokenDelta?: string;
  children: ReactNode;
};

/** A chart with its title and the value of the latest workout above it (mockup 32, ".chart"). */
function ChartBlock({ title, value, spokenValue, delta, spokenDelta, children }: BlockProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.chart}>
      <View style={styles.heading}>
        <View accessible accessibilityRole="header" style={styles.title}>
          <AppText variant="label" color={colors.textMuted}>
            {title}
          </AppText>
        </View>
        <AppText variant="number" accessibilityLabel={spokenValue}>
          {value}
        </AppText>
      </View>
      {delta !== undefined ? (
        <AppText
          variant="caption"
          color={colors.textMuted}
          style={styles.delta}
          accessibilityLabel={spokenDelta}
        >
          {delta}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

/**
 * The charts of an exercise (mockup 32, third row; 29, "Opção A completa"): the heaviest load of
 * each workout as a line and the work as bars, with the latest value above each, the workouts
 * done outside the usual position hollow, and the legend that says so. The list of workouts that
 * goes under them is `WorkoutRow`, which the screen puts in a virtualized list.
 */
export function ChartsView({ evolution }: { evolution: Evolution }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { points, measure, period, usual, selectedId, select } = evolution;
  const titles = CHART_TITLES[measure];

  const drawing = useMemo(() => {
    // Every mark says which chart it is on, so a screen reader that lands on it knows.
    const marksOf = (chart: 'max' | 'total') =>
      chartMarks(points, measure, chart, usual).map((mark) => ({
        ...mark,
        spoken: `${titles[chart]}, ${mark.spoken}`,
      }));
    const line = marksOf('max');
    const bars = marksOf('total');
    return {
      months: monthLabels(points.map((point) => point.date)),
      line,
      bars,
      lineScale: maxScale(points, measure),
      barScale: totalScale(points, measure),
    };
  }, [points, measure, usual, titles]);

  const latest = points[points.length - 1];
  if (latest === undefined) return null;

  const index = points.findIndex((point) => point.workoutId === selectedId);
  const selected = index < 0 ? null : index;
  const onSelect = (next: number | null) =>
    select(next === null ? null : (points[next]?.workoutId ?? null));
  const showLegend = usual !== null;

  return (
    <View>
      <ChartBlock
        title={titles.max}
        value={formatMax(latest.maxValue, measure)}
        spokenValue={spokenMax(latest.maxValue, measure)}
        delta={describeChange(points, period, measure)}
        spokenDelta={spokenChange(points, period, measure)}
      >
        <LineChart
          marks={drawing.line}
          ticks={drawing.lineScale.ticks}
          formatTick={drawing.lineScale.formatTick}
          months={drawing.months}
          selected={selected}
          onSelect={onSelect}
        />
        {showLegend && drawing.line.some((mark) => mark.hollow) ? (
          <Legend usual={usual} shape="dot" />
        ) : null}
      </ChartBlock>
      <ChartBlock
        title={titles.total}
        value={formatTotal(latest.total, measure)}
        spokenValue={spokenTotal(latest.total, measure)}
      >
        <BarChart
          marks={drawing.bars}
          ticks={drawing.barScale.ticks}
          formatTick={drawing.barScale.formatTick}
          months={drawing.months}
          selected={selected}
          onSelect={onSelect}
        />
        {showLegend && drawing.bars.some((mark) => mark.hollow) ? (
          <Legend usual={usual} shape="bar" />
        ) : null}
      </ChartBlock>
      {measure === 'time' ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.note}>
          {TIMED_SETS_NOTE}
        </AppText>
      ) : null}
      <AppText variant="label" color={colors.textMuted} style={styles.section}>
        TREINOS COM ESTE EXERCÍCIO
      </AppText>
    </View>
  );
}

/** A workout of the list under the charts: the point, and the position it changed from (if it did). */
export type WorkoutRowData = { point: EvolutionPoint; changedFrom: number | null };

/** The workouts of the list, newest first. */
export function workoutRows(points: readonly EvolutionPoint[]): WorkoutRowData[] {
  const changes = positionChanges(points);
  return points.map((point, index) => ({ point, changedFrom: changes[index] ?? null })).reverse();
}

type RowProps = {
  row: WorkoutRowData;
  measure: Measure;
  /**
   * The place goes on its own line under the title: true under "Todos" of the place strip. With
   * one place chosen the rows are all of it and do not repeat it (mockup 48, B), and with no strip
   * (one place in the period, or none) there is nothing to tell apart.
   */
  showPlace: boolean;
  onPress: () => void;
};

/** The work sets of a workout as the plates of the "Cargas" table: all done, loads as recorded. */
function plateItems(sets: readonly SessionSet[]): PlateBarItem[] {
  return sets.map((set, index) => ({
    key: String(index),
    kind: set.kind,
    state: 'done',
    current: false,
    measure: set.measure,
    technique: set.technique ?? null,
    today: {
      loadType: set.loadType,
      loadGrams: set.loadGrams,
      reps: set.reps,
      seconds: set.seconds,
    },
  }));
}

/** "2.163 kg" as its number and its unit, so the unit can be drawn smaller; a time stays whole. */
function splitTotal(text: string): { amount: string; unit: string | null } {
  const match = /^([\d.,]+) (kg)$/.exec(text);
  return match
    ? { amount: match[1] ?? text, unit: match[2] ?? null }
    : { amount: text, unit: null };
}

/** "28" and "NOV": the day square of a workout of the list (mockup 181 · Option 1). */
export function dayParts(iso: string): { day: string; month: string } {
  const [, month, day] = iso.split('-');
  const name = MONTH_ABBREVIATIONS[Number(month) - 1] ?? '';
  return { day: day ?? '', month: name.replace('.', '').toUpperCase() };
}

/**
 * One workout of the list (mockups 181 · Option 1 and 182 · C): the day in a square, the routine
 * and "5º exercício do treino" beside it (with the place and how the position changed, if so), the
 * work in big figures on the right, and "Cargas" in a recessed foot as wide as the card, which opens
 * the loads table of the work sets in place ("Ocultar cargas" closes it). Tapping the card opens the
 * workout. A row whose position changed has its own tinted background.
 */
export function WorkoutRow({ row, measure, showPlace, onPress }: RowProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [expanded, setExpanded] = useState(false);
  const { point, changedFrom } = row;
  const changed = changedFrom !== null;
  const prefix = CHART_TITLES[measure].totalPrefix;
  const total = splitTotal(formatTotal(point.total, measure));
  const date = dayParts(point.date);
  // Held, a cut name is shown whole (mockup 223).
  const whole = useCutFullText({ kind: 'routine', parts: point.titleParts });
  return (
    <View
      testID={`evolution-card-${point.workoutId}`}
      style={[styles.card, changed && styles.cardChanged]}
    >
      <Pressable
        testID={`evolution-row-${point.workoutId}`}
        accessibilityRole="button"
        onPress={onPress}
        onLongPress={whole.open}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.day} accessible accessibilityLabel={formatIsoDayMonth(point.date)}>
          <AppText variant="number" style={styles.dayNumber}>
            {date.day}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} style={styles.dayMonth}>
            {date.month}
          </AppText>
        </View>
        <View testID={`evolution-text-${point.workoutId}`} style={styles.rowText}>
          {/* The variation is a tag, which goes under a name that leaves it no room (mockup 140, C3). */}
          <RoutineTitle
            testID={`evolution-title-${point.workoutId}`}
            parts={point.titleParts}
            variant="body"
            textStyle={styles.rowName}
            numberOfLines={1}
            tagWraps
            onCutChange={whole.onCutChange}
          />
          <AppText variant="caption" color={colors.textMuted}>
            <Text style={styles.rowPosition}>{positionText(point.position)}</Text>
            {' do treino'}
          </AppText>
          {showPlace ? (
            <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
              {placeLabel(point.placeName)}
            </AppText>
          ) : null}
          {changed ? (
            <AppText variant="caption" color={colors.accent}>
              {positionChangeText(changedFrom, point.position)}
            </AppText>
          ) : null}
        </View>
        <View
          style={styles.rowValues}
          accessible
          accessibilityLabel={`${prefix} ${spokenTotal(point.total, measure)}`}
        >
          {/* Two texts on one baseline: a unit inside the figure's line has its "g" cut. */}
          <View style={styles.rowTotalLine}>
            <AppText variant="caption" style={styles.rowTotal}>
              {total.amount}
            </AppText>
            {total.unit === null ? null : (
              <AppText variant="caption" color={colors.textMuted} style={styles.rowUnit}>
                {total.unit}
              </AppText>
            )}
          </View>
          <AppText variant="caption" color={colors.textMuted} style={styles.rowPrefix}>
            {prefix}
          </AppText>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={expanded ? 'Ocultar cargas' : 'Cargas'}
        accessibilityState={{ expanded }}
        // Drawn 44 dp; the touch reaches 48 dp upwards, inside the card.
        hitSlop={{ top: 4 }}
        onPress={() => setExpanded((open) => !open)}
        style={({ pressed }) => [styles.foot, pressed && styles.footPressed]}
      >
        <Icon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={14}
          color={expanded ? colors.accent : colors.textSecondary}
        />
        <AppText
          variant="caption"
          color={expanded ? colors.accent : colors.textSecondary}
          style={styles.footText}
        >
          {expanded ? 'Ocultar cargas' : 'Cargas'}
        </AppText>
      </Pressable>
      {expanded ? (
        <View
          testID={`evolution-loads-${point.workoutId}`}
          accessibilityLabel={spokenSetsLine(point.workSets)}
          style={styles.expanded}
        >
          <LoadsTable
            testID={`evolution-plates-${point.workoutId}`}
            items={plateItems(point.workSets)}
          />
        </View>
      ) : null}
    </View>
  );
}

/** The space between two blocks of the list: the tinted ones must not run into each other. */
export function RowGap() {
  const styles = useThemedStyles(createStyles);
  return <View testID="evolution-gap" style={styles.gap} />;
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    chart: {
      marginTop: 12,
      padding: spacing.md,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    heading: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: 4,
    },
    title: { flexShrink: 1, paddingRight: spacing.sm },
    delta: { textAlign: 'right', marginBottom: 6 },
    legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
    legendText: { fontSize: 11.5, lineHeight: 16 },
    // ".sq" of the drawing: 14 × 10, the outline of a bar without its base.
    legendBar: {
      width: 14,
      height: 10,
      borderTopLeftRadius: 3,
      borderTopRightRadius: 3,
      borderWidth: 1.8,
      borderBottomWidth: 0,
      borderColor: colors.accent,
    },
    note: { marginTop: spacing.md },
    section: { marginTop: spacing.md, marginBottom: spacing.xs },
    // A bordered card (mockup 181 · Option 1) as wide as the chart cards above it.
    card: {
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    cardChanged: { backgroundColor: colors.accentSurface, borderColor: colors.accentDim },
    row: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
    gap: { height: 10 },
    pressed: { opacity: 0.6 },
    // The day in a square, as the Treinos tab of Análises.
    day: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayNumber: { fontSize: 18, lineHeight: 19 },
    dayMonth: {
      fontFamily: fontFamilies.semiBold,
      fontSize: 9.5,
      lineHeight: 12,
      letterSpacing: 0.5,
    },
    rowName: { fontFamily: fontFamilies.semiBold, fontSize: 15, lineHeight: 20 },
    rowPosition: { fontFamily: fontFamilies.semiBold, color: colors.textSecondary },
    rowTotalLine: { flexDirection: 'row', alignItems: 'baseline' },
    rowTotal: {
      fontFamily: fontFamilies.condensedSemiBold,
      color: colors.text,
      fontSize: 20,
      lineHeight: 24,
    },
    rowUnit: { marginLeft: 3 },
    rowPrefix: { fontSize: 11, lineHeight: 15 },
    foot: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    footPressed: { backgroundColor: colors.surface2 },
    footText: { fontFamily: fontFamilies.semiBold },
    expanded: {
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 12,
    },
    // The middle column keeps at least a third of the row, so the work never squeezes the name.
    rowText: { flex: 1, minWidth: '35%' },
    rowValues: { flexShrink: 0, alignItems: 'flex-end' },
  });
