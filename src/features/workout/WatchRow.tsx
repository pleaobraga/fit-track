import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { activityOfWorkout, type GarminActivity } from '@/db/repositories/garminQueries';
import { waitingForWatch, type LinkWorkout } from '@/domain/garmin/link';
import { RECOVERY_CHECKED } from '@/domain/garmin/recovery';
import { groupThousands, syncFailureText, updatedText } from '@/domain/garmin/text';
import { useGarminState } from '@/garmin/useGarminState';
import { useWorkoutActivity } from '@/garmin/useWorkoutActivity';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';
import { useToast } from '@/ui/toast/useToast';

import { useNow } from './useNow';

export const NOT_SENT_YET = 'O relógio ainda não mandou este treino ao Garmin Connect.';

/**
 * The watch's numbers in the card of Treino concluído (mockup 263 Tela 4): average heart rate,
 * calories and recovery, each icon beside its value; a tap opens the analysis on "Do relógio".
 * Right after the workout, before the watch sent it, "Esperando os dados do relógio" with
 * "Buscar" (mockup 268 Tela 5). Nothing with no activity, or with no Garmin key.
 */
export function WatchRow({ workout }: { workout: LinkWorkout }) {
  const activity = useWorkoutActivity(workout.id);
  const now = useNow(60_000);
  if (activity === null && !waitingForWatch(workout, false, now)) return null;
  return <WatchRowBody workout={workout} activity={activity} />;
}

function WatchRowBody({
  workout,
  activity,
}: {
  workout: LinkWorkout;
  activity: GarminActivity | null;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const db = useDb();
  const garmin = useGarminState();
  if (garmin.connected !== true) return null;

  if (activity === null) {
    const fetchNow = async () => {
      const reason = await garmin.syncNow();
      const since = garmin.lastOkAt === null ? null : updatedText(garmin.lastOkAt, Date.now());
      const failed = syncFailureText(reason, since);
      if (failed !== null) {
        toast.warn({ message: failed });
        return;
      }
      // The row reads again on the sync's notice; still nothing means the watch has not sent it.
      if (reason === 'ok' && activityOfWorkout(db, workout.id) === null) {
        toast.show({ message: NOT_SENT_YET });
      }
    };
    return (
      <View style={styles.row} testID="watch-row-waiting">
        <View style={styles.waiting}>
          <Icon name="watch" size={15} color={colors.textMuted} />
          <AppText variant="caption" color={colors.textSecondary} style={styles.waitingText}>
            Esperando os dados do relógio
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: garmin.running, busy: garmin.running }}
          disabled={garmin.running}
          hitSlop={6}
          onPress={() => void fetchNow()}
          style={({ pressed }) => [
            styles.pill,
            pressed && styles.pressed,
            garmin.running && styles.busy,
          ]}
          testID="watch-row-fetch"
        >
          <Icon
            name="refresh"
            size={14}
            color={garmin.running ? colors.textMuted : colors.accent}
          />
          <AppText
            variant="body"
            color={garmin.running ? colors.textMuted : colors.accent}
            style={styles.pillText}
          >
            {garmin.running ? 'Buscando…' : 'Buscar'}
          </AppText>
        </Pressable>
      </View>
    );
  }

  const cells: { icon: IconName; color: string; value: string; unit: string }[] = [];
  if (activity.averageHr !== null) {
    cells.push({
      icon: 'heart-pulse',
      color: colors.danger,
      value: String(activity.averageHr),
      unit: 'bpm',
    });
  }
  if (activity.calories !== null) {
    cells.push({
      icon: 'flame',
      color: colors.caution,
      value: groupThousands(activity.calories),
      unit: 'kcal',
    });
  }
  if (RECOVERY_CHECKED && activity.recoveryMinutes !== null && activity.recoveryMinutes > 0) {
    cells.push({
      icon: 'timer',
      color: colors.caution,
      value: String(Math.round(activity.recoveryMinutes / 60)),
      unit: 'h',
    });
  }
  if (cells.length === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ver os números do relógio"
      onPress={() => router.push(`/analysis/workout/${workout.id}?at=watch`)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID="watch-row"
    >
      {cells.map((cell, index) => (
        <View key={cell.icon} style={styles.cellWrap}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <View style={styles.cell}>
            <Icon name={cell.icon} size={15} color={cell.color} />
            <AppText variant="number" style={styles.value}>
              {cell.value}
            </AppText>
            <AppText variant="caption" color={colors.textMuted} style={styles.unit}>
              {cell.unit}
            </AppText>
          </View>
        </View>
      ))}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 48,
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingHorizontal: 6,
    },
    pressed: { opacity: 0.7 },
    cellWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    divider: { width: 1, height: 22, backgroundColor: colors.line1 },
    cell: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
    value: { fontSize: 19, lineHeight: 22, color: colors.text },
    unit: { fontFamily: fontFamilies.medium, fontSize: 11.5, lineHeight: 15, marginTop: 3 },
    waiting: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingLeft: 6,
    },
    waitingText: { flexShrink: 1, fontFamily: fontFamilies.medium, fontSize: 13, lineHeight: 17 },
    pill: {
      minHeight: 36,
      paddingHorizontal: 11,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    pillText: { fontFamily: fontFamilies.semiBold, fontSize: 13.5, lineHeight: 18 },
    busy: { opacity: 0.6 },
  });
