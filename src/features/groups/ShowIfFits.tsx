import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Its child on one line when it fits the room left in the row, else nothing: never a second row
 * (the set count beside the group tag, mockup 231). The child is measured once off screen.
 */
export function ShowIfFits({ children }: { children: ReactNode }) {
  const [room, setRoom] = useState<number | null>(null);
  const [need, setNeed] = useState<number | null>(null);
  const fits = room !== null && need !== null && need <= room;
  return (
    <View
      testID="show-if-fits"
      style={styles.room}
      onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
    >
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.natural} onLayout={(event) => setNeed(event.nativeEvent.layout.width)}>
          {children}
        </View>
      </View>
      {fits ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  // Room enough for the child to take its own width, whatever the row has.
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0, width: 1000 },
  natural: { alignSelf: 'flex-start', flexDirection: 'row' },
});
