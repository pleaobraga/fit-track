import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

export type MarkTone = 'done' | 'incomplete' | 'planned' | 'absence';

const MARKS: Record<MarkTone, { color: string; icon: IconName | null }> = {
  done: { color: colors.background, icon: 'check' },
  incomplete: { color: colors.accent, icon: 'alert' },
  planned: { color: colors.textSecondary, icon: null },
  absence: { color: colors.danger, icon: null },
};

/** The state of a workout or a day's entry as a small tag: filled yellow, or an outline of yellow, grey or red. */
export function StatusMark({ tone, label }: { tone: MarkTone; label: string }) {
  const { color, icon } = MARKS[tone];
  return (
    <View style={[styles.mark, styles[tone]]}>
      {icon ? <Icon name={icon} size={13} color={color} /> : null}
      <AppText variant="caption" color={color}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  done: { backgroundColor: colors.accent, borderColor: colors.accent },
  incomplete: { borderColor: colors.accent },
  planned: { borderColor: colors.line3 },
  absence: { borderColor: colors.danger },
});
