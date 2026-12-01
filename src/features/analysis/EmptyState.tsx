import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = { icon: IconName; title: string; message?: string };

/** What a list or a chart shows when there is nothing to show yet (mockup 15, ".quiet"). */
export function EmptyState({ icon, title, message }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.tile}>
        <Icon name={icon} size={28} color={colors.textFaint} />
      </View>
      <AppText variant="heading" style={styles.title}>
        {title}
      </AppText>
      {message !== undefined ? (
        <AppText variant="body" color={colors.textSecondary} style={styles.message}>
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingHorizontal: 22 },
  tile: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    backgroundColor: colors.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: 14, textAlign: 'center' },
  message: { marginTop: spacing.xs + 2, textAlign: 'center' },
});
