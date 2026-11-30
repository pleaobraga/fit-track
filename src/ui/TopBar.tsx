import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
};

export function TopBar({ title, onBack, right }: Props) {
  return (
    <View style={styles.bar}>
      {onBack ? <IconButton icon="back" onPress={onBack} accessibilityLabel="Voltar" /> : null}
      <View style={styles.title}>
        <AppText variant="heading" numberOfLines={1}>
          {title}
        </AppText>
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    minHeight: 44,
  },
  title: { flex: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
