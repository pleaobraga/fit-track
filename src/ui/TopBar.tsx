import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  /** The text of the title, or what stands for it: a routine name with its tag (`RoutineTitle`). */
  title: string | ReactElement;
  onBack?: () => void;
  right?: ReactNode;
};

export function TopBar({ title, onBack, right }: Props) {
  return (
    <View style={styles.bar}>
      {onBack ? <IconButton icon="back" onPress={onBack} accessibilityLabel="Voltar" /> : null}
      <View style={styles.title}>
        {typeof title === 'string' ? (
          <AppText variant="heading" numberOfLines={1}>
            {title}
          </AppText>
        ) : (
          title
        )}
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
