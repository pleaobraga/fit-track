import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = { label: string; icon: IconName; children: ReactNode };

/** One fact about a workout, such as its day or its duration: a small label with an icon, and the value under it. */
export function Fact({ label, icon, children }: Props) {
  return (
    <View style={styles.fact}>
      <View style={styles.label}>
        <Icon name={icon} size={14} color={colors.textMuted} />
        <AppText variant="caption" color={colors.textSecondary}>
          {label}
        </AppText>
      </View>
      <AppText variant="number">{children}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fact: { gap: 2 },
  label: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
