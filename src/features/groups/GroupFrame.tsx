import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GROUPS } from '@/domain/techniques/catalog';
import type { GroupKind } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

type Props = {
  kind: GroupKind;
  count: number;
  /** The header: the group sheet (name, members, separate). */
  onPress: () => void;
  /** The grip of the header held: the whole group is dragged. */
  onLongPressGrip: () => void;
  children: ReactNode;
};

/**
 * A group of exercises in the routine (mockup 230 · opção 1): an aqua frame around the members'
 * cards, with the grip, the link, the name, "2 exercícios · sem descanso" and a ⌄ on top.
 */
export function GroupFrame({ kind, count, onPress, onLongPressGrip, children }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const name = GROUPS[kind].name;
  return (
    <View testID="group-frame" style={styles.frame}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Arrastar o ${name}`}
          onLongPress={onLongPressGrip}
          delayLongPress={200}
          style={styles.grip}
        >
          <Icon name="grip" size={15} color={colors.warmupLine} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${count} exercícios`}
          onPress={onPress}
          style={({ pressed }) => [styles.title, pressed && styles.pressed]}
        >
          <Icon name="link" size={14} color={colors.warmup} />
          <AppText variant="label" color={colors.warmup} style={styles.name}>
            {name}
          </AppText>
          <AppText
            variant="caption"
            color={colors.textMuted}
            style={styles.count}
            numberOfLines={1}
          >
            {`${count} exercícios · sem descanso`}
          </AppText>
          <Icon name="chevron-down" size={14} color={colors.warmup} />
        </Pressable>
      </View>
      <View style={styles.members}>{children}</View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    frame: {
      marginBottom: spacing.sm,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.warmupLine,
      backgroundColor: colors.warmupTile,
      paddingHorizontal: 6,
      paddingBottom: 6,
    },
    header: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
    grip: { width: 43, height: 44, alignItems: 'center', justifyContent: 'center' },
    title: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      paddingRight: 6,
      gap: 6,
    },
    name: { fontFamily: fontFamilies.semiBold, fontSize: 13.5 },
    count: { flex: 1, minWidth: 0, marginLeft: 2, fontSize: 12 },
    members: { gap: 6 },
    pressed: { opacity: 0.78 },
  });
