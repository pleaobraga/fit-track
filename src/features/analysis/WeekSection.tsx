import type { ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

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
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';

import { FactTile } from './FactTile';
import { useWeekVolume } from './useWeekVolume';
import { WorkBarRow } from './WorkBarRow';

type Props = {
  /** The Monday chosen with the arrows; null follows the week of today. */
  week: string | null;
  onWeekChange: (week: string | null) => void;
};

/** The cards, the bars by muscle group and the lines about timed sets of one week. */
function Volume({
  volume,
  sameWeekday,
}: {
  volume: WeekVolume;
  /** True when the week before is compared only up to the same weekday. */
  sameWeekday: boolean;
}): ReactElement {
  const colors = useColors();
  return (
    <>
      <View style={styles.tiles}>
        <FactTile
          label="Trabalho da semana"
          value={formatWork(volume.work)}
          note={previousWeekNote(volume.diff, sameWeekday)}
          diff={volume.diff ?? undefined}
        />
        <FactTile
          label="Treinos"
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
              <AppText variant="label" color={colors.textMuted} style={styles.section}>
                Por grupo muscular
              </AppText>
              {volume.groups.map((group) => (
                <WorkBarRow
                  key={group.groupId}
                  label={group.name}
                  work={group.work}
                  fraction={group.fraction}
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
 * The "Semana" section of the analyses (mockup 37, option A): the week with the arrows to change
 * it, the work of the week against the week before, the workouts, and the work by muscle group.
 * A failed read (reported) leaves only the arrows and the week, so no zero is shown that is not
 * true. The rounded groups may not add up to the rounded total, and nothing here says they do.
 */
export function WeekSection({ week, onWeekChange }: Props): ReactElement {
  const colors = useColors();
  const { monday, today, sameWeekday, volume } = useWeekVolume(week);
  const caption = weekCaption(monday, today);

  return (
    <ScrollView
      testID="week-scroll"
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.weekRow}>
        <IconButton
          icon="back"
          accessibilityLabel="Semana anterior"
          onPress={() => onWeekChange(shiftWeek(monday, -1))}
        />
        <View
          accessible
          accessibilityLabel={`Semana de ${spokenWeekRange(monday)}, ${caption}`}
          style={styles.week}
        >
          <AppText variant="heading">{formatWeekRange(monday)}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {caption}
          </AppText>
        </View>
        {hasNextWeek(monday, today) ? (
          <IconButton
            icon="chevron-right"
            accessibilityLabel="Próxima semana"
            onPress={() => onWeekChange(nextWeekChoice(monday, today))}
          />
        ) : (
          <View style={styles.arrowSpace} />
        )}
      </View>
      {volume !== null ? <Volume volume={volume} sameWeekday={sameWeekday} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  week: { flex: 1, alignItems: 'center' },
  arrowSpace: { width: 44, height: 44 },
  tiles: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  empty: { textAlign: 'center', paddingVertical: spacing.xxl },
  section: { marginTop: spacing.lg },
  note: { marginTop: spacing.sm },
});
