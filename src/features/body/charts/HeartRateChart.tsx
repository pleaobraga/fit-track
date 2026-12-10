import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { formatTime } from '@/domain/dates';
import { thinLine } from '@/domain/garmin/setBands';
import type { Samples } from '@/domain/garmin/heartRate';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

export type ChartBand = { start: number; end: number; color: string; opacity: number };
export type ChartMark = { at: number; text: string; color: string };

const GRID = [100, 130, 160];

/** The column at the right of the plot that holds the grid numbers (mockup 273 · opção 1). */
export const GRID_GUTTER = 28;

/** The width the line, the bands and the grid lines take: the chart's less the numbers' column. */
export function plotWidth(width: number, grid: boolean): number {
  return grid ? Math.max(width - GRID_GUTTER, 0) : width;
}

/**
 * The beats a chart spans. A workout spans at least 85 to 170, more when the readings go past;
 * a night (`fit`) spans its own readings with 5 beats of room, so its line is not flat.
 */
export function heartRange(samples: Samples, fit = false): [number, number] {
  const readings = samples.values.filter((value): value is number => value !== null);
  if (readings.length === 0) return [85, 170];
  const low = readings.reduce((a, b) => (b < a ? b : a));
  const high = readings.reduce((a, b) => (b > a ? b : a));
  if (fit) return [low - 5, high + 5];
  return [Math.min(85, low - 5), Math.max(170, high + 5)];
}

/** The grid of a chart: 100, 130 and 160 for a workout; every 10 beats inside a night's span. */
export function gridLines(range: [number, number], fit = false): number[] {
  if (!fit) return GRID;
  const [low, high] = range;
  const step = high - low > 50 ? 20 : 10;
  const lines: number[] = [];
  for (let beats = Math.ceil((low + 1) / step) * step; beats < high; beats += step)
    lines.push(beats);
  return lines;
}

/**
 * A heart-rate line between two moments (mockup 265): the bands behind it, the line thinned to
 * one point per dp and broken over gaps, and optionally the grid with its beats, three clock
 * times below, the peak over chosen sets and a label under each set.
 */
export function HeartRateChart({
  samples,
  from,
  to,
  height,
  bands,
  grid = false,
  times = false,
  peaks = [],
  labels = [],
  middleAt,
  fit = false,
  testID,
}: {
  samples: Samples;
  from: number;
  to: number;
  height: number;
  bands: ChartBand[];
  grid?: boolean;
  times?: boolean;
  peaks?: ChartMark[];
  labels?: ChartMark[];
  /** The middle time under the chart; the middle of the span by default. */
  middleAt?: number;
  /** Spans the readings alone (a night), instead of the workout's 85 to 170. */
  fit?: boolean;
  testID?: string;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const [low, high] = heartRange(samples, fit);
  const lines = gridLines([low, high], fit);
  const span = Math.max(to - from, 1);
  const plot = plotWidth(width, grid);
  const x = (at: number) => ((at - from) / span) * plot;
  const y = (beats: number) => height - 6 - ((beats - low) / (high - low)) * (height - 12);
  const segments = plot > 0 ? thinLine(samples, from, to, Math.round(plot)) : [];

  return (
    <View testID={testID}>
      <View style={{ height }} onLayout={onLayout} testID={testID ? `${testID}-area` : undefined}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {bands.map((band, index) => (
              <Rect
                key={index}
                x={x(band.start)}
                y={0}
                width={Math.max(x(band.end) - x(band.start), 1)}
                height={height}
                rx={2}
                fill={band.color}
                fillOpacity={band.opacity}
              />
            ))}
            {grid
              ? lines
                  .filter((beats) => beats > low && beats < high)
                  .map((beats) => (
                    <Line
                      key={beats}
                      x1={0}
                      x2={plot}
                      y1={y(beats)}
                      y2={y(beats)}
                      stroke={colors.line1}
                      strokeDasharray="3 3"
                    />
                  ))
              : null}
            {grid
              ? lines
                  .filter((beats) => beats > low && beats < high)
                  .map((beats) => (
                    <SvgText
                      key={`t${beats}`}
                      x={width - 2}
                      y={y(beats) + 3}
                      fill={colors.textMuted}
                      fontSize={9}
                      textAnchor="end"
                      fontFamily={fontFamilies.regular}
                    >
                      {String(beats)}
                    </SvgText>
                  ))
              : null}
            {segments.map((segment, index) =>
              segment.length > 1 ? (
                <Polyline
                  key={index}
                  points={segment
                    .map((point) => `${x(point.at).toFixed(1)},${y(point.value).toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke={colors.danger}
                  strokeWidth={1.7}
                  strokeLinejoin="round"
                />
              ) : null,
            )}
            {peaks.map((peak) => (
              <SvgText
                key={`p${peak.at}`}
                x={x(peak.at)}
                y={Math.max(y(Number(peak.text)) - 6, 10)}
                fill={peak.color}
                fontSize={10}
                textAnchor="middle"
                fontFamily={fontFamilies.semiBold}
              >
                {peak.text}
              </SvgText>
            ))}
          </Svg>
        ) : null}
      </View>
      {labels.length > 0 && width > 0 ? (
        <View style={styles.labels}>
          {labels.map((label) => (
            <AppText
              key={`l${label.at}`}
              variant="caption"
              color={label.color}
              style={[styles.label, { left: x(label.at) - 14 }]}
            >
              {label.text}
            </AppText>
          ))}
        </View>
      ) : null}
      {times ? (
        <View style={[styles.times, grid && styles.timesBesideGrid]}>
          {[from, middleAt ?? from + span / 2, to].map((at) => (
            <AppText key={at} variant="caption" color={colors.textMuted} style={styles.time}>
              {formatTime(at)}
            </AppText>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  labels: { height: 14, marginTop: 2 },
  label: {
    position: 'absolute',
    width: 28,
    textAlign: 'center',
    fontFamily: fontFamilies.semiBold,
    fontSize: 10,
    lineHeight: 14,
  },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  timesBesideGrid: { paddingRight: GRID_GUTTER },
  time: { fontSize: 10.5, lineHeight: 14 },
});
