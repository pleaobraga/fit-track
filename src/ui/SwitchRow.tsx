import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  label: string;
  /** A line under the label saying what the switch does. */
  caption?: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

/** A row with a title and an on/off switch; the whole row is the touch target. */
export function SwitchRow({ label, caption, value, onChange }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <View style={styles.texts}>
        <AppText variant="body">{label}</AppText>
        {caption ? (
          <AppText variant="caption" color={colors.textMuted}>
            {caption}
          </AppText>
        ) : null}
      </View>
      <SwitchTrack value={value} />
    </Pressable>
  );
}

/** The track and the knob of a switch, with no touch of their own: the row around it is the target. */
export function SwitchTrack({ value }: { value: boolean }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View
      testID="switch-track"
      style={[styles.track, { backgroundColor: value ? colors.accentFill : colors.surface3 }]}
    >
      <View
        testID="switch-knob"
        style={[
          styles.knob,
          value
            ? { left: KNOB_LEFT_ON, backgroundColor: colors.onAccent }
            : { left: KNOB_LEFT_OFF, backgroundColor: colors.textMuted },
        ]}
      />
    </View>
  );
}

const KNOB_LEFT_OFF = 3;
const KNOB_LEFT_ON = 21;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 54,
      paddingHorizontal: 14,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    texts: { flex: 1 },
    track: { width: 44, height: 26, borderRadius: 13 },
    knob: { position: 'absolute', top: 3, width: 20, height: 20, borderRadius: 10 },
  });
