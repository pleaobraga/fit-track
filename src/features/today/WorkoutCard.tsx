import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';

import { PlaceLine } from '../places/PlaceLine';
import { RoutineGroups } from '../routines/RoutineGroups';

type Props = {
  testID?: string;
  title: string;
  /** Elapsed time text for an active workout (e.g. "26 min"), or total duration for a finished workout. */
  detail: string;
  /** Optional time range shown beside the total duration on a finished workout (e.g. "06:45 – 11:02"). */
  detailSecondary?: string;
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
  detailSecondary,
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
      {setsProgress ? (
        <View
          style={[
            styles.statusPill,
            styles.livePill,
            { backgroundColor: colors.accentTile, borderColor: colors.accentDim, borderWidth: 1 },
          ]}
        >
          <Icon name="play" size={11} color={colors.accent} />
          <AppText variant="caption" color={colors.accent} style={styles.statusText}>
            Em andamento
          </AppText>
        </View>
      ) : null}
      <View style={styles.titleRow}>
        <RoutineTitle title={title} style={styles.title} />
        {!setsProgress && onPress && !notConcluded ? (
          <View style={[styles.statusPill, { backgroundColor: colors.upSurface }]}>
            <Icon name="check" size={12} color={colors.up} />
            <AppText variant="caption" color={colors.up} style={styles.statusText}>
              Feito
            </AppText>
          </View>
        ) : null}
      </View>
      <RoutineGroups groups={groups} />
      {place === null ? null : (
        <View style={styles.place}>
          <PlaceLine name={place} />
        </View>
      )}
      {setsProgress ? (
        <View style={styles.stats}>
          <View style={styles.statBox}>
            <AppText variant="caption" color={colors.textMuted}>
              Séries feitas
            </AppText>
            <View style={styles.statValueRow}>
              <View style={[styles.statIcon, { backgroundColor: colors.accentTile }]}>
                <Icon name="dumbbell" size={14} color={colors.accent} />
              </View>
              <AppText variant="heading" color={colors.text} style={styles.statValue}>
                {setsProgress}
              </AppText>
            </View>
          </View>
          <View style={styles.statBox}>
            <AppText variant="caption" color={colors.textMuted}>
              Decorrido
            </AppText>
            <View style={styles.statValueRow}>
              <View style={[styles.statIcon, { backgroundColor: colors.warmupTile }]}>
                <Icon name="clock" size={14} color={colors.warmup} />
              </View>
              <AppText variant="heading" color={colors.text} style={styles.statValue}>
                {detail}
              </AppText>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.detailWell}>
          <Icon name="clock" size={15} color={colors.warmup} />
          <View style={styles.detailValues}>
            <AppText variant="label" color={colors.textSecondary}>
              {detail}
            </AppText>
            {detailSecondary ? (
              <AppText variant="label" color={colors.textSecondary}>
                {detailSecondary}
              </AppText>
            ) : null}
          </View>
        </View>
      )}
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
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
      marginTop: 4,
    },
    livePill: { alignSelf: 'flex-start', marginTop: 0, marginBottom: spacing.xs },
    statusText: { fontFamily: fontFamilies.semiBold },
    place: { marginTop: spacing.sm },
    stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
    statBox: {
      flex: 1,
      paddingHorizontal: 11,
      paddingVertical: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      gap: 6,
    },
    statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statIcon: {
      width: 24,
      height: 24,
      borderRadius: 7,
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
    detailValues: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    flag: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md },
    action: { marginTop: spacing.lg },
  });
