import { Pressable, StyleSheet, View } from 'react-native';

import { formatSetTime, spokenSetTime } from '@/domain/measure';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { UnitSelector } from './UnitSelector';

type StartProps = {
  onType: () => void;
  onPressUnit: () => void;
};

type RunningProps = {
  /** The colour of the kind of the set: the running time. */
  color: string;
  elapsedSeconds: number;
};

/**
 * The first step of a timed set: the clock at zero, the unit selector and the way to type the
 * time. The button that starts the stopwatch is the one at the foot of the screen.
 */
export function StopwatchStart({ onType, onPressUnit }: StartProps) {
  const colors = useColors();
  return (
    <View>
      <View style={styles.clockRow}>
        <AppText variant="title" color={colors.text} style={styles.clock}>
          0:00
        </AppText>
        <View style={styles.unit}>
          <UnitSelector unit="min" onPress={onPressUnit} />
        </View>
      </View>
      <Pressable accessibilityRole="button" onPress={onType} hitSlop={8} style={styles.link}>
        <AppText variant="body" color={colors.textSecondary} style={styles.linkText}>
          digitar o tempo
        </AppText>
      </Pressable>
    </View>
  );
}

/** The stopwatch running: the time on its way, nothing else. "Parar" is at the foot of the screen. */
export function StopwatchRunning({ color, elapsedSeconds }: RunningProps) {
  return (
    <View
      accessible
      accessibilityLabel={`Cronômetro, ${spokenSetTime(elapsedSeconds)}`}
      style={styles.clockRow}
    >
      <AppText variant="title" color={color} style={styles.clock}>
        {formatSetTime(elapsedSeconds)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // The clock stays centred; the unit selector hangs to its right, as in the mockup.
  clockRow: { alignItems: 'center', paddingTop: 18, paddingBottom: 16 },
  clock: { fontSize: 80, lineHeight: 80, letterSpacing: 0.5 },
  unit: { position: 'absolute', left: '50%', marginLeft: 70, bottom: 24 },
  link: { alignItems: 'center', marginTop: 14, paddingBottom: 4 },
  linkText: { fontFamily: fontFamilies.regular, fontSize: 14, textDecorationLine: 'underline' },
});
