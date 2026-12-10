import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

const HEIGHT = 18;

/** Where each value sits in a box of `width` × `height`, 2 dp in from every edge. */
export function sparkPoints(values: number[], width: number, height = HEIGHT): [number, number][] {
  const low = Math.min(...values);
  const range = Math.max(...values) - low || 1;
  return values.map((value, index) => [
    (index * (width - 4)) / (values.length - 1) + 2,
    height - 2 - ((value - low) / range) * (height - 4),
  ]);
}

/**
 * The small line of the last days under a number (mockup 259 Tela 3), with a dot on the last
 * day. Fewer than two values draw nothing.
 */
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const [width, setWidth] = useState(0);
  if (values.length < 2) return null;
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const points = width > 0 ? sparkPoints(values, width) : [];
  const last = points[points.length - 1];
  return (
    <View style={{ height: HEIGHT }} onLayout={onLayout} testID="sparkline">
      {last ? (
        <Svg width={width} height={HEIGHT}>
          <Polyline
            points={points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth={1.6}
            strokeOpacity={0.8}
          />
          <Circle cx={last[0]} cy={last[1]} r={2.4} fill={color} />
        </Svg>
      ) : null}
    </View>
  );
}
