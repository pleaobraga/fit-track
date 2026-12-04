import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { PlaceLine } from '../places/PlaceLine';
import { RoutineGroups } from '../routines/RoutineGroups';

type Props = {
  testID?: string;
  title: string;
  /** The clock line under the title, such as "início 18:18, 26 min". */
  detail: string;
  /** Optional completed/total sets text shown alongside elapsed time on an active workout (mockup 76 B2). */
  setsProgress?: string;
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

/** A workout of the Today screen (mockup 76 B2): in progress, with its button, or done today, to open. */
export function WorkoutCard({
  testID,
  title,
  detail,
  setsProgress,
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
      <View style={styles.titleRow}>
        <AppText variant="title" numberOfLines={2} style={styles.title}>
          {title}
        </AppText>
        {onPress && !notConcluded ? (
          <View style={[styles.donePill, { backgroundColor: colors.upSurface }]}>
            <Icon name="check" size={12} color={colors.up} />
            <AppText variant="caption" color={colors.up} style={styles.doneText}>
              Feito
            </AppText>
          </View>
        ) : null}
      </View>
      {place === null ? null : (
        <View style={styles.place}>
          <PlaceLine name={place} />
        </View>
      )}
      {setsProgress ? (
        <View style={styles.stats}>
          <View style={styles.statBox}>
            <View style={styles.statHead}>
              <View style={[styles.statIcon, { backgroundColor: colors.accentTile }]}>
                <Icon name="dumbbell" size={12} color={colors.accent} />
              </View>
              <AppText variant="caption" color={colors.textMuted}>
                Séries feitas
              </AppText>
            </View>
            <AppText variant="label" color={colors.text} style={styles.statValue}>
              {setsProgress}
            </AppText>
          </View>
          <View style={styles.statBox}>
            <View style={styles.statHead}>
              <View style={[styles.statIcon, { backgroundColor: colors.warmupTile }]}>
                <Icon name="clock" size={12} color={colors.warmup} />
              </View>
              <AppText variant="caption" color={colors.textMuted}>
                Decorrido
              </AppText>
            </View>
            <AppText variant="label" color={colors.text} style={styles.statValue}>
              {detail}
            </AppText>
          </View>
        </View>
      ) : (
        <View style={styles.detailWell}>
          <Icon name="clock" size={15} color={colors.warmup} />
          <AppText variant="label" color={colors.textSecondary} style={styles.detailText}>
            {detail}
          </AppText>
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
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    pressed: { backgroundColor: colors.surface2 },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    title: { flex: 1 },
    donePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
      marginTop: 4,
    },
    doneText: { fontFamily: fontFamilies.semiBold },
    place: { marginTop: spacing.xs },
    stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
    statBox: {
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      gap: 4,
    },
    statHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    statIcon: {
      width: 22,
      height: 22,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statValue: { fontFamily: fontFamilies.semiBold },
    detailWell: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: spacing.md,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    detailText: { flex: 1 },
    flag: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md },
    action: { marginTop: spacing.lg },
  });
