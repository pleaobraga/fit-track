import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import type { GarminActivity } from '@/db/repositories/garminQueries';
import { leftText, RECOVERY_CHECKED } from '@/domain/garmin/recovery';
import { groupThousands } from '@/domain/garmin/text';
import { zoneMinutes } from '@/domain/garmin/workoutNumbers';
import { useGarminConnected } from '@/garmin/useGarminState';
import { useWorkoutActivity } from '@/garmin/useWorkoutActivity';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { ZoneBars } from '../body/charts/ZoneBars';
import { NumberWithIcon } from '../body/NumberWithIcon';
import { WorkoutHeartRateCard } from './WorkoutHeartRateCard';

type Props = {
  workoutId: string;
  /** Where the section sits in the scroll, to open the screen on it. */
  onLayout?: (event: LayoutChangeEvent) => void;
};

/**
 * "Do relógio" in Análise do treino (mockup 263 Tela 3): the watch's calories, heart rate and
 * minutes per zone for this workout. Nothing at all with no activity or no Garmin key.
 */
export function WatchSection({ workoutId, onLayout }: Props) {
  const activity = useWorkoutActivity(workoutId);
  if (activity === null) return null;
  return <WatchSectionBody activity={activity} onLayout={onLayout} />;
}

function WatchSectionBody({
  activity,
  onLayout,
}: {
  activity: GarminActivity;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const connected = useGarminConnected();
  if (connected !== true) return null;
  const zones = zoneMinutes(activity);
  const recovery = RECOVERY_CHECKED ? activity.recoveryMinutes : null;

  return (
    <View onLayout={onLayout} testID="watch-section">
      <AppText variant="caption" color={colors.textMuted} style={styles.section}>
        Do relógio
      </AppText>
      <View style={styles.card}>
        <View style={styles.numbers}>
          {activity.calories === null ? (
            <View />
          ) : (
            <NumberWithIcon
              label="Calorias"
              icon="flame"
              iconColor={colors.caution}
              value={groupThousands(activity.calories)}
              unit="kcal"
              size="medium"
            />
          )}
          {activity.averageHr === null ? null : (
            <NumberWithIcon
              label="Batimento"
              icon="heart-pulse"
              iconColor={colors.danger}
              value={String(activity.averageHr)}
              unit="bpm"
              size="medium"
              after={activity.maxHr === null ? undefined : `máx. ${activity.maxHr}`}
              afterColor={colors.textMuted}
            />
          )}
        </View>
        {zones === null ? null : (
          <>
            <AppText variant="caption" color={colors.textMuted} style={styles.zonesTitle}>
              Tempo em cada zona
            </AppText>
            <ZoneBars minutes={zones} />
          </>
        )}
        {recovery === null || recovery <= 0 ? null : (
          <View style={styles.recovery} testID="watch-recovery">
            <Icon name="timer" size={14} color={colors.caution} />
            <AppText variant="caption" color={colors.textSecondary} style={styles.recoveryText}>
              {'O relógio pediu '}
              <AppText variant="caption" style={[styles.recoveryText, styles.strong]}>
                {leftText(recovery)}
              </AppText>
              {' de recuperação'}
            </AppText>
          </View>
        )}
      </View>
      <WorkoutHeartRateCard activity={activity} />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    section: {
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
      marginLeft: 2,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      fontFamily: fontFamilies.semiBold,
    },
    card: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    numbers: { flexDirection: 'row', justifyContent: 'space-between' },
    zonesTitle: {
      fontFamily: fontFamilies.medium,
      fontSize: 12,
      lineHeight: 16,
      marginTop: 10,
      marginBottom: 5,
    },
    recovery: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    recoveryText: { fontSize: 12.5, lineHeight: 17 },
    strong: { fontFamily: fontFamilies.semiBold, color: colors.text },
  });
