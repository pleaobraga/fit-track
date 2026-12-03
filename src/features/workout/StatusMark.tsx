import { StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

export type MarkTone = 'done' | 'incomplete' | 'planned' | 'absence';

function markFor(tone: MarkTone, colors: ColorPalette): { color: string; icon: IconName | null } {
  switch (tone) {
    case 'done':
      return { color: colors.onAccent, icon: 'check' };
    case 'incomplete':
      return { color: colors.accent, icon: 'alert' };
    case 'planned':
      return { color: colors.textSecondary, icon: null };
    case 'absence':
      return { color: colors.danger, icon: null };
  }
}

/** The state of a workout or a day's entry as a small tag: filled accent, or an outline of accent, grey or red. */
export function StatusMark({ tone, label }: { tone: MarkTone; label: string }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { color, icon } = markFor(tone, colors);
  return (
    <View style={[styles.mark, styles[tone]]}>
      {icon ? <Icon name={icon} size={13} color={color} /> : null}
      <AppText variant="caption" color={color}>
        {label}
      </AppText>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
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
    done: { backgroundColor: colors.accentFill, borderColor: colors.accentFill },
    incomplete: { borderColor: colors.accent },
    planned: { borderColor: colors.line3 },
    absence: { borderColor: colors.danger },
  });
