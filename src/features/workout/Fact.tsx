import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = {
  label: string;
  icon: IconName;
  /** Makes the fact tappable, with a pencil beside the label to say it can be changed. */
  onPress?: () => void;
  /** Cuts the value to this many lines, with an ellipsis. Default: it wraps as long as it needs. */
  numberOfLines?: number;
  children: ReactNode;
};

/** One fact about a workout, such as its day or its duration: a small label with an icon, and the value under it. */
export function Fact({ label, icon, onPress, numberOfLines, children }: Props) {
  const colors = useColors();
  const content = (
    <>
      <View style={styles.label}>
        <Icon name={icon} size={14} color={colors.textMuted} />
        <AppText variant="caption" color={colors.textSecondary}>
          {label}
        </AppText>
        {onPress ? <Icon name="edit" size={12} color={colors.textMuted} /> : null}
      </View>
      <AppText variant="number" numberOfLines={numberOfLines}>
        {children}
      </AppText>
    </>
  );
  if (!onPress) return <View style={styles.fact}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.fact, styles.touch, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fact: { gap: 2 },
  touch: { minHeight: 44, justifyContent: 'center' },
  label: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pressed: { opacity: 0.6 },
});
