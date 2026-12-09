import { Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { slopTo48 } from '@/ui/touch';

type Props = {
  /** "Bi-set · 1 de 2". */
  label: string;
  onPress?: () => void;
};

/**
 * The group of the exercise on the set screen (mockup 231 · opção 1): a tag in the secondary accent
 * beside the muscle group, with a link. A tap opens the round.
 */
export function GroupTag({ label, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      testID="group-tag"
      accessibilityRole="button"
      accessibilityLabel={`Grupo: ${label}`}
      hitSlop={slopTo48(23)}
      onPress={onPress}
      style={({ pressed }) => [styles.tag, pressed && styles.pressed]}
    >
      <Icon name="link" size={12} color={colors.warmup} />
      <AppText variant="label" color={colors.warmup} style={styles.text} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    tag: {
      flexShrink: 0,
      height: 23,
      paddingHorizontal: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.warmupLine,
      backgroundColor: colors.warmupTile,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    text: { fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16 },
    pressed: { opacity: 0.78 },
  });
