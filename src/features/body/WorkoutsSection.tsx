import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  ALL_ROUTINES,
  historyOf,
  onlyOnWatchText,
  onlyOnWatchTitle,
  routineChips,
  watchWorkoutTitle,
  watchWorkoutWhen,
  zoneMinutes,
  type LinkedActivity,
  type WatchActivity,
} from '@/domain/garmin/workoutNumbers';
import { groupThousands } from '@/domain/garmin/text';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ChipStrip } from '@/ui/ChipStrip';
import { Icon } from '@/ui/Icon';

import { BodyCard, BodySection } from './BodySection';
import { CaloriesAndHeartChart } from './charts/CaloriesAndHeartChart';
import { ZoneBars } from './charts/ZoneBars';
import { NumberWithIcon } from './NumberWithIcon';

type Props = {
  /** Strength activities, newest first. */
  activities: WatchActivity[];
  last: LinkedActivity | null;
  /** The notice of the last workout of the app when the watch has nothing for it. */
  noWatch: string | null;
  onlyOnWatch: WatchActivity[];
};

/**
 * "Batimento e calorias dos treinos" (mockup 261 Tela 2 and Tela 4): the last workout with the
 * watch in detail, then the history of the last 8, by routine.
 */
export function WorkoutsSection({ activities, last, noWatch, onlyOnWatch }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [chip, setChip] = useState(ALL_ROUTINES);
  if (last === null) return null;
  const chips = [{ key: ALL_ROUTINES, label: 'Todas' }, ...routineChips(activities)];
  const chosen = chips.some((item) => item.key === chip) ? chip : ALL_ROUTINES;
  const history = historyOf(activities, chosen);
  const zones = zoneMinutes(last);
  const openWorkout = (id: string) => router.push(`/analysis/workout/${id}`);

  return (
    <BodySection title="Batimento e calorias dos treinos">
      {noWatch === null ? null : (
        <View style={styles.notice} testID="no-watch">
          <Icon name="watch" size={15} color={colors.textMuted} />
          <AppText variant="caption" color={colors.textSecondary} style={styles.noticeText}>
            {noWatch}
          </AppText>
        </View>
      )}
      <BodyCard testID="workouts-card">
        <View style={styles.head}>
          <AppText variant="body" style={styles.title} numberOfLines={1}>
            {watchWorkoutTitle(last.workout)}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} style={styles.when}>
            {watchWorkoutWhen(last)}
          </AppText>
        </View>
        <View style={styles.numbers}>
          {last.calories === null ? (
            <View />
          ) : (
            <NumberWithIcon
              label="Calorias"
              icon="flame"
              iconColor={colors.caution}
              value={groupThousands(last.calories)}
              unit="kcal"
              size="medium"
            />
          )}
          {last.averageHr === null ? null : (
            <NumberWithIcon
              label="Batimento"
              icon="heart-pulse"
              iconColor={colors.danger}
              value={String(last.averageHr)}
              unit="bpm"
              size="medium"
              after={last.maxHr === null ? undefined : `máx. ${last.maxHr}`}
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
        <Pressable
          accessibilityRole="button"
          onPress={() => openWorkout(last.workout.id)}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          testID="open-last-workout"
        >
          <AppText variant="body" color={colors.accent} style={styles.linkText}>
            Ver a análise deste treino
          </AppText>
          <Icon name="chevron-right" size={16} color={colors.accent} />
        </Pressable>
        <View style={styles.history}>
          <ChipStrip testID="workouts-chips" choices={chips} value={chosen} onChange={setChip} />
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.square, { backgroundColor: colors.caution }]} />
              <AppText variant="caption" color={colors.textSecondary} style={styles.legendText}>
                calorias
              </AppText>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.danger }]} />
              <AppText variant="caption" color={colors.textSecondary} style={styles.legendText}>
                batimento médio
              </AppText>
            </View>
          </View>
          <CaloriesAndHeartChart points={history} onPress={openWorkout} />
        </View>
      </BodyCard>
      {onlyOnWatch.map((activity) => (
        <View key={activity.id} style={styles.only} testID={`only-watch-${activity.id}`}>
          <BodyCard>
            <AppText variant="caption" color={colors.textMuted} style={styles.onlyLabel}>
              Só no relógio
            </AppText>
            <View style={styles.onlyHead}>
              <AppText variant="body" style={styles.onlyTitle} numberOfLines={1}>
                {onlyOnWatchTitle(activity)}
              </AppText>
              {activity.calories === null ? null : (
                <View style={styles.onlyCalories}>
                  <Icon name="flame" size={13} color={colors.caution} />
                  <AppText variant="body" style={styles.onlyNumber}>
                    {groupThousands(activity.calories)}
                  </AppText>
                </View>
              )}
            </View>
            <AppText variant="caption" color={colors.textSecondary} style={styles.onlyText}>
              {onlyOnWatchText(activity)}
            </AppText>
          </BodyCard>
        </View>
      ))}
    </BodySection>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    notice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingVertical: 10,
      paddingHorizontal: 12,
      marginBottom: 8,
    },
    noticeText: { flex: 1, fontSize: 12.5, lineHeight: 17 },
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
    title: { flexShrink: 1, fontFamily: fontFamilies.semiBold, fontSize: 15, lineHeight: 20 },
    when: { fontSize: 12.5, lineHeight: 16 },
    numbers: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
    zonesTitle: {
      fontFamily: fontFamilies.medium,
      fontSize: 12,
      lineHeight: 16,
      marginTop: 10,
      marginBottom: 5,
    },
    link: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
      marginTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    linkText: { fontFamily: fontFamilies.semiBold, fontSize: 13, lineHeight: 18 },
    pressed: { opacity: 0.7 },
    history: { paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line1 },
    legend: { flexDirection: 'row', gap: 14, marginTop: 10, marginBottom: 6 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    square: { width: 10, height: 10, borderRadius: 3, opacity: 0.55 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    legendText: { fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16 },
    only: { marginTop: 8 },
    onlyLabel: { fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16 },
    onlyHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
    onlyTitle: { flex: 1, fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 19 },
    onlyCalories: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    onlyNumber: { fontFamily: fontFamilies.semiBold, fontSize: 13.5, lineHeight: 18 },
    onlyText: { fontSize: 12.5, lineHeight: 17, marginTop: 6 },
  });
