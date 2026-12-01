import { StyleSheet, View } from 'react-native';

import type { SetKind } from '@/domain/workouts/types';

import { Plate } from './Plate';

/** The sets of a routine as small outlined dumbbells, one per set, for a list row. */
export function MiniPlates({ kinds }: { kinds: SetKind[] }) {
  return (
    // The row already says "1 aquec. + 3 trab." in words; the drawing adds nothing for a screen reader.
    <View style={styles.row} importantForAccessibility="no-hide-descendants">
      {kinds.map((kind, index) => (
        <Plate
          // The order is the identity: sets of one kind have nothing else to tell them apart.
          key={index}
          testID="mini-plate"
          kind={kind}
          state="pending"
          current={false}
          size="mini"
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
