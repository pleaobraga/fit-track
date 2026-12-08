import { useMemo, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { monthLabels, workTicks } from '@/domain/analysis/chartScale';
import type { ChartMark } from '@/domain/analysis/evolution';
import {
  shortDate,
  stackColor,
  type StackedPoint,
  type StackKey,
} from '@/domain/analysis/stackedEvolution';
import { PERIOD_OPTIONS } from '@/domain/analysis/period';
import { formatWork, formatWorkNumber } from '@/domain/analysis/work';
import { formatIsoDayMonth } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Segmented } from '@/ui/Segmented';

import { BarChart } from './charts/BarChart';
import { workTickFormatter } from './ChartsView';
import { DiffValue } from './DiffValue';
import { EmptyState } from './EmptyState';
import { PlaceFilterStrip } from './PlaceFilterStrip';
import type { StackedEvolution } from './useStackedEvolution';

/** Up to this many bars, each has its date under it; more, and the months are written instead. */
const MAX_DATED_BARS = 6;

type Props = {
  title: string;
  /** Oldest first; at least one. */
  points: StackedPoint[];
  order: StackKey[];
  selectedId: string | null;
  onSelect(workoutId: string | null): void;
  /** False: the legend writes the numbers without "kg", for long names (mockup 200). */
  legendUnit?: boolean;
};

/**
 * The work of each workout as stacked bars (mockup 199, option 1): the work of the selected
 * workout (the newest when none is) in big figures, the difference to the one before as the app's
 * triangle without + or − ("primeira vez" for the first), the bars split by group or exercise with
 * the others dimmed, and the legend below, centred, with the parts of the workout shown.
 */
export function StackedEvolutionView({
  title,
  points,
  order,
  selectedId,
  onSelect,
  legendUnit = true,
}: Props): ReactElement | null {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const palette = colors.combinations;

  const drawing = useMemo(() => {
    const marks: ChartMark[] = points.map((point) => {
      const label = `${shortDate(point.date)}: ${formatWork(point.total)}`;
      return {
        value: point.total,
        hollow: false,
        label,
        spoken: `${formatIsoDayMonth(point.date)}: ${formatWork(point.total)}`,
        slices: order.map((key, index) => ({
          value: point.parts.get(key.key) ?? 0,
          color: stackColor(index, palette),
        })),
      };
    });
    const dates = points.map((point) => point.date);
    const ticks = workTicks(points.map((point) => point.total));
    return {
      marks,
      ticks,
      formatTick: workTickFormatter(ticks),
      labels: points.length <= MAX_DATED_BARS ? dates.map(shortDate) : monthLabels(dates),
    };
  }, [points, order, palette]);

  const index = points.findIndex((point) => point.workoutId === selectedId);
  const shown = points[index] ?? points[points.length - 1];
  if (shown === undefined) return null;

  return (
    <View testID="stacked-card" style={styles.card}>
      <View style={styles.heading}>
        <View accessible accessibilityRole="header" style={styles.title}>
          <AppText variant="label" color={colors.textMuted}>
            {title}
          </AppText>
        </View>
        <View style={styles.figures}>
          <AppText variant="number">{formatWork(shown.total)}</AppText>
          {shown.diff === null ? (
            <AppText variant="caption" color={colors.textMuted} style={styles.first}>
              primeira vez
            </AppText>
          ) : (
            <DiffValue diff={shown.diff} />
          )}
        </View>
      </View>
      <BarChart
        marks={drawing.marks}
        ticks={drawing.ticks}
        formatTick={drawing.formatTick}
        months={drawing.labels}
        selected={index < 0 ? null : index}
        onSelect={(next) => onSelect(next === null ? null : (points[next]?.workoutId ?? null))}
        dimOthers
      />
      <View testID="stacked-legend" style={styles.legend}>
        {order.map((key, position) => {
          const work = shown.parts.get(key.key) ?? 0;
          const value = formatWork(work);
          return (
            <View
              key={key.key}
              accessible
              accessibilityLabel={`${key.label}, ${value}`}
              style={styles.legendItem}
            >
              <View style={[styles.swatch, { backgroundColor: stackColor(position, palette) }]} />
              <AppText
                variant="caption"
                color={colors.textSecondary}
                numberOfLines={1}
                style={styles.legendText}
              >
                {key.label}
              </AppText>
              <AppText variant="caption" color={colors.text} style={styles.legendValue}>
                {legendUnit ? value : formatWorkNumber(work)}
              </AppText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * What the routine and the group screens share under their title: the period, the row of places
 * (when there are two or more in the period), and the chart, or "Nenhum treino neste período".
 */
export function StackedControls({
  evolution,
  title,
  legendUnit,
}: {
  evolution: StackedEvolution<unknown>;
  title: string;
  legendUnit?: boolean;
}): ReactElement {
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      <View style={styles.period}>
        <Segmented
          options={PERIOD_OPTIONS}
          value={evolution.period}
          onChange={evolution.setPeriod}
        />
      </View>
      {evolution.places.length > 0 ? (
        <PlaceFilterStrip
          choices={evolution.places}
          value={evolution.place}
          onChange={evolution.setPlace}
        />
      ) : null}
      {evolution.points.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState icon="chart" title="Nenhum treino neste período" />
        </View>
      ) : (
        <StackedEvolutionView
          title={title}
          points={evolution.points}
          order={evolution.order}
          selectedId={evolution.selectedId}
          onSelect={evolution.select}
          legendUnit={legendUnit}
        />
      )}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.md,
      padding: spacing.md,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    heading: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 4,
    },
    title: { flexShrink: 1, paddingRight: spacing.sm, paddingTop: 8 },
    figures: { alignItems: 'flex-end' },
    first: { fontFamily: fontFamilies.medium },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      columnGap: 14,
      rowGap: 4,
      marginTop: spacing.xs,
    },
    // Each item fits the card: the name is cut with "…", the mark and the value stay (mockup 221).
    legendItem: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 5 },
    swatch: { width: 9, height: 9, borderRadius: 2, flexShrink: 0 },
    legendText: { flexShrink: 1, fontSize: 11.5, lineHeight: 16 },
    legendValue: {
      flexShrink: 0,
      fontSize: 11.5,
      lineHeight: 16,
      fontFamily: fontFamilies.semiBold,
    },
    period: { marginTop: spacing.md },
    // As the exercise evolution: the quiet message 96 under the period.
    empty: { marginTop: 96 },
  });
