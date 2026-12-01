import { Pressable, StyleSheet, View } from 'react-native';

import { formatSetTime } from '@/domain/measure';
import { formatClock } from '@/domain/workouts/estimate';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { UnitSelector } from './ValueStepper';

type StartProps = {
  /** The colour of the kind of the set: the outline of the start button. */
  color: string;
  onStart: () => void;
  onType: () => void;
  onPressUnit: () => void;
};

type RunningProps = {
  /** The colour of the kind of the set: the running time and the stop button. */
  color: string;
  elapsedSeconds: number;
  onStop: () => void;
};

type StopwatchButtonProps = {
  label: string;
  icon: 'play' | 'stop';
  color: string;
  filled: boolean;
  onPress: () => void;
};

function StopwatchButton({ label, icon, color, filled, onPress }: StopwatchButtonProps) {
  const textColor = filled ? colors.background : color;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled ? { backgroundColor: color } : { borderColor: color },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={18} color={textColor} testID={`stopwatch-${icon}-icon`} />
      <AppText variant="heading" color={textColor}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** The first step of a timed set: the clock at zero, the way to start it, or to type the time. */
export function StopwatchStart({ color, onStart, onType, onPressUnit }: StartProps) {
  return (
    <View>
      <View style={styles.clockRow}>
        <AppText variant="title" color={colors.text} style={styles.clock}>
          0:00
        </AppText>
        <View style={styles.unit}>
          <UnitSelector unit="s" onPress={onPressUnit} />
        </View>
      </View>
      <StopwatchButton
        label="Iniciar cronômetro"
        icon="play"
        color={color}
        filled={false}
        onPress={onStart}
      />
      <Pressable accessibilityRole="button" onPress={onType} hitSlop={8} style={styles.link}>
        <AppText variant="body" color={colors.textSecondary} style={styles.linkText}>
          digitar o tempo
        </AppText>
      </Pressable>
    </View>
  );
}

/** The stopwatch running: the time on its way and the button that stops it, nothing else. */
export function StopwatchRunning({ color, elapsedSeconds, onStop }: RunningProps) {
  return (
    <View>
      <View
        accessible
        accessibilityLabel={`Cronômetro, ${formatSetTime(elapsedSeconds)}`}
        style={styles.clockRow}
      >
        <AppText variant="title" color={color} style={styles.clock}>
          {formatClock(elapsedSeconds)}
        </AppText>
      </View>
      <StopwatchButton label="Parar" icon="stop" color={color} filled onPress={onStop} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The clock stays centred; the unit selector hangs to its right, as in the mockup.
  clockRow: { alignItems: 'center', paddingTop: 18, paddingBottom: 16 },
  clock: { fontSize: 80, lineHeight: 80, letterSpacing: 0.5 },
  unit: { position: 'absolute', left: '50%', marginLeft: 70, bottom: 24 },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  pressed: { opacity: 0.85 },
  link: { alignItems: 'center', marginTop: 14, paddingBottom: 4 },
  linkText: { fontFamily: fontFamilies.regular, fontSize: 14, textDecorationLine: 'underline' },
});
