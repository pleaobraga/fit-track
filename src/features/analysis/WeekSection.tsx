import type { ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { spokenSeconds } from '@/domain/analysis/comparison';
import {
  formatWeekRange,
  hasNextWeek,
  nextWeekChoice,
  shiftWeek,
  spokenWeekRange,
  weekCaption,
} from '@/domain/analysis/week';
import {
  previousWeekNote,
  setCountText,
  spokenAgainstPreviousWeek,
  type WeekVolume,
} from '@/domain/analysis/weekVolume';
import { formatWork, TIMED_SETS_NOTE } from '@/domain/analysis/work';
import { formatSetTime } from '@/domain/measure';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { FactTile } from './FactTile';
import { useWeekVolume } from './useWeekVolume';
import { WorkBarRow } from './WorkBarRow';

type Props = {
  /** The Monday chosen with the arrows; null follows the week of today. */
  week: string | null;
  onWeekChange: (week: string | null) => void;
};

/** The cards, the bars by muscle group (mockup 100 Option 2) and the lines about timed sets. */
function Volume({
  volume,
  sameWeekday,
}: {
  volume: WeekVolume;
  /** True when the week before is compared only up to the same weekday. */
  sameWeekday: boolean;
}): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <>
      <View style={styles.tiles}>
        <FactTile
          label="Trabalho da semana"
          icon="dumbbell"
          iconColor={colors.accent}
          iconBg={colors.accentTile}
          value={formatWork(volume.work)}
          note={previousWeekNote(volume.diff, sameWeekday)}
          diff={volume.diff ?? undefined}
        />
        <FactTile
          label="Treinos"
          icon="calendar"
          iconColor={colors.warmup}
          iconBg={colors.warmupTile}
          value={String(volume.workoutCount)}
          note={`${setCountText(volume.setCount)} de trabalho`}
        />
      </View>

      {volume.workoutCount === 0 ? (
        <AppText variant="body" color={colors.textMuted} style={styles.empty}>
          Nenhum treino nesta semana.
        </AppText>
      ) : (
        <>
          {volume.groups.length > 0 ? (
            <>
              <AppText variant="caption" color={colors.textMuted} style={styles.section}>
                Por grupo muscular
              </AppText>
              <View style={styles.groupsCard}>
                {volume.groups.map((group, index) => (
                  <WorkBarRow
                    key={group.groupId}
                    label={group.name}
                    work={group.work}
                    fraction={group.fraction}
                    divided={index > 0}
                    footer={{
                      note: setCountText(group.sets),
                      diff: group.diff,
                      spoken:
                        group.diff === null
                          ? setCountText(group.sets)
                          : `${setCountText(group.sets)}, ${spokenAgainstPreviousWeek(group.diff, sameWeekday)}`,
                    }}
                  />
                ))}
              </View>
            </>
          ) : null}
          {volume.timedGroups.map((group) => (
            <View
              key={group.groupId}
              accessible
              accessibilityLabel={`${group.name}: ${setCountText(group.sets)} por tempo, ${spokenSeconds(group.seconds)}`}
              style={styles.note}
            >
              <AppText variant="caption" color={colors.textMuted}>
                {`${group.name}: ${setCountText(group.sets)} por tempo, ${formatSetTime(group.seconds)}.`}
              </AppText>
            </View>
          ))}
          {volume.hasTimedSets ? (
            <AppText variant="caption" color={colors.textMuted} style={styles.note}>
              {TIMED_SETS_NOTE}
            </AppText>
          ) : null}
        </>
      )}
    </>
  );
}

/**
 * The "Semana" section of the analyses (mockups 99 and 100 Option 2): tactile week selector
 * card, two summary cards with coloured icons, and muscle-group work bars inside a surface1 card
 * with 12 dp padding and hairline line1 dividers.
 */
export function WeekSection({ week, onWeekChange }: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { monday, today, sameWeekday, volume } = useWeekVolume(week);
  const caption = weekCaption(monday, today);
  const canGoNext = hasNextWeek(monday, today);

  return (
    <ScrollView
      testID="week-scroll"
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.weekCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Semana anterior"
          onPress={() => onWeekChange(shiftWeek(monday, -1))}
          hitSlop={4}
          style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
        >
          <Icon name="back" size={18} color={colors.text} />
        </Pressable>
        <View
          accessible
          accessibilityLabel={`Semana de ${spokenWeekRange(monday)}, ${caption}`}
          style={styles.week}
        >
          <AppText variant="heading" style={styles.weekRange}>
            {formatWeekRange(monday)}
          </AppText>
          <AppText variant="caption" color={canGoNext ? colors.textMuted : colors.accent}>
            {caption}
          </AppText>
        </View>
        {canGoNext ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Próxima semana"
            onPress={() => onWeekChange(nextWeekChoice(monday, today))}
            hitSlop={4}
            style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
          >
            <Icon name="chevron-right" size={18} color={colors.text} />
          </Pressable>
        ) : (
          <View style={styles.arrowSpace} />
        )}
      </View>
      {volume !== null ? <Volume volume={volume} sameWeekday={sameWeekday} /> : null}
    </ScrollView>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.xl },
    weekCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
      padding: 6,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    arrow: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    arrowPressed: { backgroundColor: colors.surface2 },
    week: { flex: 1, alignItems: 'center' },
    weekRange: { fontFamily: fontFamilies.semiBold },
    arrowSpace: { width: 40, height: 40 },
    tiles: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
    empty: { textAlign: 'center', paddingVertical: spacing.xxl },
    section: {
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
      marginLeft: 2,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      fontFamily: fontFamilies.semiBold,
    },
    groupsCard: {
      paddingHorizontal: 13,
      paddingVertical: 2,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    note: { marginTop: spacing.sm },
  });
