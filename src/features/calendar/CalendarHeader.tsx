import { Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
    >
      <Icon name={icon} color={colors.textSecondary} />
    </Pressable>
  );
}

/** The arrows and the title of the period the calendar shows. */
export function CalendarHeader({ title, previousLabel, nextLabel, onPrevious, onNext }: Props) {
  return (
    <View style={styles.header}>
      <Arrow icon="back" label={previousLabel} onPress={onPrevious} />
      <AppText variant="title" numberOfLines={1} style={styles.title}>
        {title}
      </AppText>
      <Arrow icon="chevron-right" label={nextLabel} onPress={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  title: { flex: 1, textAlign: 'center', fontSize: 22, lineHeight: 28 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
