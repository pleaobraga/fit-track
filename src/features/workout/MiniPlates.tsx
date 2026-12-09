import { StyleSheet, View } from 'react-native';

import type { SetKind } from '@/domain/workouts/types';
import { useColors } from '@/theme/ThemeProvider';

type Props = {
  kinds: SetKind[];
  /** Which sets are done, by position; a done set is drawn filled. Without it all are outlined. */
  done?: boolean[];
  /** Position of the active set, highlighted with a subtle halo ring (mockups 80 and 82). */
  currentIndex?: number;
  /**
   * Which sets have a technique (parts, extras or a way): a short dash under their dumbbell (mockup
   * 232). Nothing is added under the row when no set is marked.
   */
  marked?: boolean[];
};

/**
 * The sets of a workout as 19×12 lying-down dumbbells (mockups 77, 82, 87 and 103):
 * filled when done, outlined when pending, and softly ringed when active.
 */
export function MiniPlates({ kinds, done, currentIndex, marked }: Props) {
  const colors = useColors();
  const anyMarked = marked?.some(Boolean) ?? false;
  return (
    // The row already says "1 aquec. + 3 trab." in words; the drawing adds nothing for a screen reader.
    <View style={styles.row} importantForAccessibility="no-hide-descendants">
      {kinds.map((kind, index) => {
        const color = kind === 'warmup' ? colors.warmupSet : colors.workSet;
        const filled = Boolean(done?.[index]);
        const current = currentIndex === index;
        const plateFill = filled ? { backgroundColor: color } : { backgroundColor: 'transparent' };
        const plateBorder = { borderColor: color, borderWidth: 1.2 };
        const plate = (
          <View
            key={index}
            testID="mini-plate"
            style={[
              styles.dumbbell,
              current && [
                styles.currentHalo,
                {
                  backgroundColor: kind === 'warmup' ? colors.warmupSetTile : colors.workSetTile,
                  borderColor: color,
                },
              ],
            ]}
          >
            <View style={[styles.outerPlate, plateFill, plateBorder]} />
            <View style={[styles.innerPlate, plateFill, plateBorder]} />
            <View style={[styles.bar, { backgroundColor: color }]} />
            <View style={[styles.innerPlate, plateFill, plateBorder]} />
            <View style={[styles.outerPlate, plateFill, plateBorder]} />
          </View>
        );
        if (!anyMarked) return plate;
        return (
          // The order is the identity: sets of one kind have nothing else to tell them apart.
          <View key={index} style={styles.markedColumn}>
            {plate}
            <View
              testID={marked?.[index] ? 'mini-plate-mark' : undefined}
              style={[styles.mark, marked?.[index] ? { backgroundColor: color } : null]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  dumbbell: {
    width: 19,
    height: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentHalo: {
    width: 23,
    height: 16,
    borderRadius: 5,
    borderWidth: 1,
    paddingHorizontal: 1,
  },
  outerPlate: { width: 2.5, height: 7, borderRadius: 1, marginHorizontal: 0.3 },
  innerPlate: { width: 3, height: 10.5, borderRadius: 1, marginHorizontal: 0.3 },
  bar: { width: 5.5, height: 1.6, borderRadius: 1 },
  markedColumn: { alignItems: 'center', gap: 2.5 },
  mark: { width: 11, height: 2.5, borderRadius: 2 },
});
