import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Props = {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  format: (n: number) => string;
};

type StepButtonProps = {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ icon, label, disabled, onPress }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

export function Stepper({ value, onChange, min, max, format }: Props) {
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

const styles = StyleSheet.create({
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
});
