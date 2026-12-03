import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { PlaceLine } from '../places/PlaceLine';
import { RoutineGroups } from '../routines/RoutineGroups';

type Props = {
  testID?: string;
  title: string;
  /** The clock line under the title, such as "início 18:18, 26 min". */
  detail: string;
  /** The place's name; null or absent: no line. */
  place?: string | null;
  groups: string[];
  /** Marks a workout that ended without being concluded. */
  notConcluded?: boolean;
  /** Makes the whole card a button. */
  onPress?: () => void;
  /** Below the groups, such as the button that continues the workout. */
  children?: ReactNode;
};

/** A workout of the Today screen: in progress, with its button, or done today, to open. */
export function WorkoutCard({
  testID,
  title,
  detail,
  place = null,
  groups,
  notConcluded = false,
  onPress,
  children,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const content = (
    <>
      <AppText variant="title" numberOfLines={2}>
        {title}
      </AppText>
      <View style={styles.detail}>
        <Icon name="clock" size={16} color={colors.textSecondary} />
        <AppText variant="label" color={colors.textSecondary}>
          {detail}
        </AppText>
      </View>
      {place === null ? null : (
        <View style={styles.place}>
          <PlaceLine name={place} />
        </View>
      )}
      <RoutineGroups groups={groups} />
      {notConcluded ? (
        <View style={styles.flag}>
          <Icon name="alert" size={14} color={colors.accent} />
          <AppText variant="caption" color={colors.accent}>
            não concluído
          </AppText>
        </View>
      ) : null}
      {children ? <View style={styles.action}>{children}</View> : null}
    </>
  );

  if (!onPress) {
    return (
      <View testID={testID} style={styles.card}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.sm,
      padding: spacing.lg,
      borderRadius: radius.xl,
      backgroundColor: colors.surface1,
    },
    pressed: { backgroundColor: colors.surface2 },
    detail: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs },
    place: { marginTop: spacing.xs },
    flag: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md },
    action: { marginTop: spacing.lg },
  });
