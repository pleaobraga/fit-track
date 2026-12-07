import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

type Props = {
  title: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
};

function Arrow({
  icon,
  label,
  onPress,
}: {
  icon: 'back' | 'chevron-right';
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
    >
      <Icon name={icon} size={18} color={colors.text} />
    </Pressable>
  );
}

/** The period bar of the calendar (mockup 102): tactile surface1 card with surface0 arrow buttons. */
export function CalendarHeader({ title, previousLabel, nextLabel, onPrevious, onNext }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.header}>
      <Arrow icon="back" label={previousLabel} onPress={onPrevious} />
      <AppText variant="heading" numberOfLines={1} style={styles.title}>
        {title}
      </AppText>
      <Arrow icon="chevron-right" label={nextLabel} onPress={onNext} />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: spacing.md,
      padding: 6,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    title: { flex: 1, textAlign: 'center', fontFamily: fontFamilies.semiBold },
    arrow: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { backgroundColor: colors.surface2 },
  });
