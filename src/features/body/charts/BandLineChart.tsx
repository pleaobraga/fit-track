import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { lineSegments, xPositions } from '@/domain/garmin/history';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';

import { TrainingTicks } from './TrainingTicks';

/** The beats (or ms, hours…) a line spans, with room above and below. */
export function lineRange(
  values: (number | null)[],
  band: { low: number; high: number } | null,
): [number, number] {
  const present = values.filter((value): value is number => value !== null);
  const all = band === null ? present : [...present, band.low, band.high];
  if (all.length === 0) return [0, 1];
  const low = all.reduce((a, b) => (b < a ? b : a));
  const high = all.reduce((a, b) => (b > a ? b : a));
  const room = Math.max((high - low) * 0.25, 1);
  return [low - room, high + room];
}

/**
 * The line of a history (mockup 266 Tela 1): one point per day by its date, a hole where a day
 * has none, the normal band behind it when there is one, a dot on the last day, and a tick
 * under each training day.
 */
export function BandLineChart({
  values,
  trained,
  band,
  color,
  height = 110,
}: {
  values: (number | null)[];
  trained: boolean[];
  band: { low: number; high: number } | null;
  color: string;
  height?: number;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const [low, high] = lineRange(values, band);
  const y = (value: number) => height - 4 - ((value - low) / (high - low)) * (height - 8);
  const xs = width > 0 ? xPositions(values.length, width - 8).map((x) => x + 4) : [];
  const segments = width > 0 ? lineSegments(values, xs) : [];
  const lastIndex = values.reduce<number>(
    (found, value, index) => (value === null ? found : index),
    -1,
  );

  return (
    <View testID="band-line-chart">
      <View style={{ height }} onLayout={onLayout} testID="band-line-chart-area">
        {width > 0 ? (
          <Svg width={width} height={height}>
            {band === null ? null : (
              <>
                <Rect
                  testID="normal-band"
                  x={0}
                  y={y(band.high)}
                  width={width}
                  height={Math.max(y(band.low) - y(band.high), 1)}
                  fill={colors.accentTile}
                />
                <SvgText
                  x={width - 2}
                  y={y(band.high) - 3}
                  fill={colors.textMuted}
                  fontSize={9}
                  textAnchor="end"
                  fontFamily={fontFamilies.regular}
                >
                  seu normal
                </SvgText>
              </>
            )}
            {segments.map((segment, index) =>
              segment.length > 1 ? (
                <Polyline
                  key={index}
                  points={segment
                    .map((point) => `${point.x.toFixed(1)},${y(point.value).toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.8}
                  strokeLinejoin="round"
                />
              ) : (
                <Circle
                  key={index}
                  cx={segment[0]?.x ?? 0}
                  cy={y(segment[0]?.value ?? 0)}
                  r={1.8}
                  fill={color}
                />
              ),
            )}
            {lastIndex >= 0 ? (
              <Circle cx={xs[lastIndex] ?? 0} cy={y(values[lastIndex] ?? 0)} r={3.2} fill={color} />
            ) : null}
          </Svg>
        ) : null}
      </View>
      <TrainingTicks trained={trained} />
    </View>
  );
}
