import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { GROUPS } from '@/domain/techniques/catalog';
import type { GroupKind } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { FitFirst } from '@/ui/FitFirst';
import { Icon } from '@/ui/Icon';

type Props = {
  kind: GroupKind;
  count: number;
  /** The header: the group sheet (name, members, separate). Without it the header is only text. */
  onPress?: () => void;
  /** The grip of the header held: the whole group is dragged. Without it there is no grip. */
  onLongPressGrip?: () => void;
  /** After the name; default "2 exercícios · sem descanso". Resumo says "volta 2 de 4" (mockup 233). */
  caption?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * A group of exercises in the routine (mockup 230 · opção 1): an aqua frame around the members'
 * cards, with the grip, the link, the name, "2 exercícios · sem descanso" and a ⌄ on top.
 */
export function GroupFrame({
  kind,
  count,
  onPress,
  onLongPressGrip,
  caption,
  style,
  children,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const name = GROUPS[kind].name;
  const text = caption ?? `${count} exercícios · sem descanso`;
  return (
    <View testID="group-frame" style={[styles.frame, style]}>
      <View style={[styles.header, !onLongPressGrip && styles.headerPlain]}>
        {onLongPressGrip ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Arrastar o ${name}`}
            onLongPress={onLongPressGrip}
            delayLongPress={200}
            style={styles.grip}
          >
            <Icon name="grip" size={15} color={colors.warmupLine} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole={onPress ? 'button' : 'text'}
          accessibilityLabel={onPress ? `${name}, ${count} exercícios` : `${name}, ${text}`}
          disabled={!onPress}
          onPress={onPress}
          style={({ pressed }) => [styles.title, pressed && styles.pressed]}
        >
          <Icon name="link" size={14} color={colors.warmup} />
          <AppText variant="label" color={colors.warmup} style={styles.name}>
            {name}
          </AppText>
          {caption === undefined ? (
            // Shortened to "N exercícios" instead of cut when it does not fit (mockup 251).
            <View style={styles.countRoom}>
              <FitFirst
                testID="group-caption"
                candidates={[text, `${count} exercícios`]}
                render={(candidate) => (
                  <AppText
                    variant="caption"
                    color={colors.textMuted}
                    style={styles.countText}
                    numberOfLines={1}
                  >
                    {candidate}
                  </AppText>
                )}
              />
            </View>
          ) : (
            <AppText
              variant="caption"
              color={colors.textMuted}
              style={styles.count}
              numberOfLines={1}
            >
              {text}
            </AppText>
          )}
          {onPress ? <Icon name="chevron-down" size={14} color={colors.warmup} /> : null}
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
    headerPlain: { minHeight: 36, paddingLeft: 10 },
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
    countRoom: { flex: 1, minWidth: 0, marginLeft: 2, flexDirection: 'row' },
    countText: { fontSize: 12 },
    members: { gap: 6 },
    pressed: { opacity: 0.78 },
  });
