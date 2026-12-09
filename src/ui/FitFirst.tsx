import { useState, type ReactElement } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props<T> = {
  /** The forms of a text, longest first. */
  candidates: readonly T[];
  /** One line of text for a candidate. */
  render: (candidate: T) => ReactElement;
  testID?: string;
  /** The room in its row; by default it takes the rest of the row (`flex: 1`). */
  style?: StyleProp<ViewStyle>;
};

/**
 * The longest of several forms of a text that fits the room left in the row, on one line (mockup
 * 251 · Tela 2): each form is measured once off screen, and the first whose width fits is drawn;
 * when none fits, the last. Before the measures arrive it draws the last (the shortest), so
 * nothing is ever shown cut and then fixed.
 */
export function FitFirst<T>({ candidates, render, testID = 'fit-first', style }: Props<T>) {
  const [room, setRoom] = useState<number | null>(null);
  const [widths, setWidths] = useState<Record<number, number>>({});
  const last = candidates.length - 1;
  const measured = room !== null && candidates.every((_, index) => widths[index] !== undefined);
  const chosen = measured ? candidates.findIndex((_, index) => widths[index]! <= room + 0.5) : -1;
  const shown = candidates[chosen >= 0 ? chosen : last];
  return (
    <View
      testID={testID}
      style={[styles.room, style]}
      onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
    >
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {candidates.map((candidate, index) => (
          <View
            key={index}
            testID={`${testID}-measure-${index}`}
            style={styles.natural}
            onLayout={(event) => {
              const width = event.nativeEvent.layout.width;
              setWidths((known) => (known[index] === width ? known : { ...known, [index]: width }));
            }}
          >
            {render(candidate)}
          </View>
        ))}
      </View>
      {shown === undefined ? null : render(shown)}
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  // Room enough for each form to take its own width, whatever the row has.
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0, width: 1000 },
  natural: { alignSelf: 'flex-start', flexDirection: 'row' },
});
