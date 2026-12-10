import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';

/** A small tick under each training day of a history chart (mockup 266). */
export function TrainingTicks({ trained }: { trained: boolean[] }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      {trained.map((day, index) => (
        <View key={index} style={styles.slot}>
          {day ? (
            <View
              testID="training-tick"
              style={[styles.tick, { backgroundColor: colors.textMuted }]}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: 8, marginTop: 6, paddingHorizontal: 2 },
  slot: { flex: 1, alignItems: 'center' },
  tick: { width: 2, height: 6, borderRadius: 1 },
});
