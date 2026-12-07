import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { slopTo48 } from './touch';
import { Icon, type IconName } from './Icon';

type Props = {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  format: (n: number) => string;
  /** A small line under the value, such as what the value means. */
  caption?: string;
};

type StepButtonProps = {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ icon, label, disabled, onPress }: StepButtonProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      // Drawn 44 dp; the touch reaches 48 dp (validation point F).
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

export function Stepper({ value, onChange, min, max, format, caption }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <StepButton
        icon="minus"
        label="Diminuir"
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
      />
      <View style={styles.value} accessibilityLiveRegion="polite">
        <AppText variant="number" style={styles.valueText}>
          {format(value)}
        </AppText>
        {caption ? (
          <AppText variant="caption" color={colors.textMuted} style={styles.caption}>
            {caption}
          </AppText>
        ) : null}
      </View>
      <StepButton
        icon="plus"
        label="Aumentar"
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    button: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.4 },
    value: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.xs },
    valueText: { textAlign: 'center' },
    caption: { marginTop: 2, textAlign: 'center' },
  });
