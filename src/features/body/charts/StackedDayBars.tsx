import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';

import { TrainingTicks } from './TrainingTicks';

/**
 * The calories of each day of a history (mockup 266 Tela 2): active below in yellow, resting
 * above, as tall as the day's total against the biggest day; a tick under training days.
 */
export function StackedDayBars({
  stacks,
  trained,
  height = 110,
}: {
  stacks: { active: number; resting: number }[];
  trained: boolean[];
  height?: number;
}) {
  const colors = useColors();
  const top = Math.max(...stacks.map((day) => day.active + day.resting), 1);
  return (
    <View testID="stacked-day-bars">
      <View style={[styles.row, { height }]}>
        {stacks.map((day, index) => (
          <View key={index} style={styles.slot}>
            <View style={[styles.bar, { height: ((day.active + day.resting) / top) * height }]}>
              <View style={{ flex: day.resting, backgroundColor: colors.restingCalories }} />
              <View
                testID={`stack-active-${index}`}
                style={{ flex: day.active, backgroundColor: colors.caution }}
              />
            </View>
          </View>
        ))}
      </View>
      <TrainingTicks trained={trained} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 2 },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '70%', maxWidth: 10, borderRadius: 2, overflow: 'hidden' },
});
