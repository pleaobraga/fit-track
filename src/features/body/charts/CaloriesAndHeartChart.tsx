import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline, Rect } from 'react-native-svg';

import type { HistoryPoint } from '@/domain/garmin/workoutNumbers';
import { useColors } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';

const HEIGHT = 64;
const BAR_WIDTH = 16;

/** Where the bars and the line sit in a chart `width` wide: a column per workout. */
export function chartGeometry(points: HistoryPoint[], width: number, height = HEIGHT) {
  const step = width / Math.max(points.length, 1);
  const calories = points.map((point) => point.calories ?? 0);
  const top = Math.max(...calories, 1);
  const hearts = points.map((point) => point.averageHr).filter((v): v is number => v !== null);
  const low = Math.min(...hearts) - 5;
  const range = Math.max(Math.max(...hearts) + 5 - low, 1);
  return points.map((point, index) => {
    const center = index * step + step / 2;
    const barHeight = ((point.calories ?? 0) / top) * height;
    return {
      center,
      barHeight,
      heartY:
        point.averageHr === null
          ? null
          : height - 4 - ((point.averageHr - low) / range) * (height - 8),
    };
  });
}

/**
 * The history of the workouts with the watch (mockup 261 Tela 2): calories as bars, the average
 * heart rate as a line, the dates below. A tap on a column opens that workout.
 */
export function CaloriesAndHeartChart({
  points,
  onPress,
}: {
  points: HistoryPoint[];
  onPress: (workoutId: string) => void;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const geometry = width > 0 ? chartGeometry(points, width) : [];
  const line = geometry.filter((item) => item.heartY !== null);
  return (
    <View onLayout={onLayout} testID="calories-heart-chart">
      <View style={{ height: HEIGHT }}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {geometry.map((item, index) => (
              <Rect
                key={points[index]?.workoutId}
                x={item.center - BAR_WIDTH / 2}
                y={HEIGHT - item.barHeight}
                width={BAR_WIDTH}
                height={item.barHeight}
                rx={4}
                fill={colors.caution}
                fillOpacity={index === geometry.length - 1 ? 1 : 0.55}
              />
            ))}
            {line.length > 1 ? (
              <Polyline
                points={line
                  .map((item) => `${item.center.toFixed(1)},${item.heartY?.toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke={colors.danger}
                strokeWidth={2}
              />
            ) : null}
            {line.map((item) => (
              <Circle
                key={item.center}
                cx={item.center}
                cy={item.heartY ?? 0}
                r={3}
                fill={colors.danger}
              />
            ))}
          </Svg>
        ) : null}
      </View>
      <View style={styles.labels}>
        {points.map((point) => (
          <AppText
            key={point.workoutId}
            variant="caption"
            color={colors.textMuted}
            style={styles.label}
          >
            {point.label}
          </AppText>
        ))}
      </View>
      {/* One tap area per workout, over its bar and date. */}
      <View style={styles.taps}>
        {points.map((point) => (
          <Pressable
            key={point.workoutId}
            accessibilityRole="button"
            accessibilityLabel={`Treino de ${point.label}`}
            onPress={() => onPress(point.workoutId)}
            style={styles.tap}
            testID={`history-${point.workoutId}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  labels: { flexDirection: 'row' },
  label: { flex: 1, textAlign: 'center', fontSize: 10, lineHeight: 14 },
  taps: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  tap: { flex: 1 },
});
