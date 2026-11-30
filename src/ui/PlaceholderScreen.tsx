import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Screen } from './Screen';

type Props = {
  title: string;
  /** The sentence under the title. Left out on tabs that a later task fills. */
  message?: string;
  /** Shown at the top right, level with the title. */
  right?: ReactNode;
};

/** A tab screen (so it adds no bottom space of its own) that only shows its title, until the task that builds it replaces it. */
export function PlaceholderScreen({ title, message, right }: Props) {
  return (
    <Screen inTab>
      <View style={styles.header}>
        <AppText variant="title" numberOfLines={1} style={styles.title}>
          {title}
        </AppText>
        {right}
      </View>
      {message ? (
        <AppText variant="body" color={colors.textSecondary} style={styles.message}>
          {message}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.lg,
    minHeight: 44 + spacing.lg,
  },
  title: { flex: 1 },
  message: { marginTop: spacing.md },
});
