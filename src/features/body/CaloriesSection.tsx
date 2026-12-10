import { StyleSheet, View } from 'react-native';

import {
  averageLabel,
  daysCount,
  NO_COMPARISON,
  noDataText,
  type Average,
  type CaloriesRow,
  type WeekCalories,
} from '@/domain/garmin/calories';
import { groupThousands } from '@/domain/garmin/text';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

import type { HistoryMetric } from '@/domain/garmin/history';

import { BodyCard, BodySection } from './BodySection';
import { NumberWithIcon } from './NumberWithIcon';

/**
 * "Calorias do dia e da semana" (mockup 262 Tela 3 and Tela 4): the average of the ended days,
 * the days with and without a workout, then one row per day from today backwards.
 */
export function CaloriesSection({
  week,
  onOpen,
}: {
  week: WeekCalories;
  onOpen?: (metric: HistoryMetric) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (week.rows.every((row) => row.total === null)) return null;
  const top = Math.max(...week.rows.map((row) => row.total ?? 0), 1);
  const today = week.rows[0]?.date ?? '';

  return (
    <BodySection title="Calorias do dia e da semana">
      <BodyCard testID="calories-card" onPress={onOpen ? () => onOpen('calories') : undefined}>
        {week.average === null ? null : (
          <NumberWithIcon
            testID="calories-average"
            label={averageLabel(week.average.days)}
            icon="flame"
            iconColor={colors.caution}
            value={groupThousands(week.average.value)}
            unit="kcal"
            size="medium"
          />
        )}
        {week.training !== null && week.resting !== null ? (
          <View style={styles.compare}>
            <Block
              label="Dias de treino"
              icon="dumbbell"
              color={colors.accent}
              average={week.training}
            />
            <Block
              label="Dias sem treino"
              icon="sofa"
              color={colors.textMuted}
              average={week.resting}
            />
          </View>
        ) : week.average === null ? null : (
          <View style={styles.noCompare}>
            <Icon name="info" size={14} color={colors.textMuted} />
            <AppText variant="caption" color={colors.textSecondary} style={styles.noCompareText}>
              {NO_COMPARISON}
            </AppText>
          </View>
        )}
        <View style={styles.rows}>
          {week.rows.map((row, index) => (
            <Row key={row.date} row={row} top={top} first={index === 0} today={today} />
          ))}
        </View>
      </BodyCard>
    </BodySection>
  );
}

function Block({
  label,
  icon,
  color,
  average,
}: {
  label: string;
  icon: IconName;
  color: string;
  average: Average;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.block}>
      <NumberWithIcon
        label={label}
        icon={icon}
        iconColor={color}
        value={groupThousands(average.value)}
        unit="kcal"
        note={daysCount(average.days)}
      />
    </View>
  );
}

function Row({
  row,
  top,
  first,
  today,
}: {
  row: CaloriesRow;
  top: number;
  first: boolean;
  today: string;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.row, !first && styles.rowLine]} testID={`calories-${row.date}`}>
      <AppText
        variant="caption"
        color={row.isToday ? colors.text : colors.textMuted}
        style={styles.day}
      >
        {row.label}
      </AppText>
      {row.total === null ? (
        <AppText variant="caption" color={colors.textSecondary} style={styles.noData}>
          {noDataText(row.date, today)}
        </AppText>
      ) : (
        <>
          <View style={styles.track}>
            <View
              testID={`active-${row.date}`}
              style={{ width: `${(row.active / top) * 100}%`, backgroundColor: colors.caution }}
            />
            <View
              testID={`resting-${row.date}`}
              style={{
                width: `${(row.resting / top) * 100}%`,
                backgroundColor: colors.restingCalories,
              }}
            />
          </View>
          <AppText variant="body" style={styles.total}>
            {groupThousands(row.total)}
          </AppText>
          <View style={styles.trained}>
            {row.trained ? (
              <Icon
                name="dumbbell"
                size={13}
                color={colors.textMuted}
                testID={`trained-${row.date}`}
              />
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    compare: { flexDirection: 'row', gap: 8, marginTop: 8 },
    block: {
      flex: 1,
      minWidth: 0,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingVertical: 8,
      paddingHorizontal: 9,
    },
    noCompare: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 8 },
    noCompareText: { flex: 1, fontSize: 12.5, lineHeight: 17 },
    rows: { marginTop: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 40 },
    rowLine: { borderTopWidth: 1, borderTopColor: colors.line1 },
    day: { width: 34, fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16 },
    noData: { flex: 1, fontSize: 12.5, lineHeight: 17, paddingVertical: 8 },
    track: {
      flex: 1,
      height: 9,
      borderRadius: 4,
      backgroundColor: colors.surface0,
      flexDirection: 'row',
      overflow: 'hidden',
    },
    total: {
      width: 46,
      textAlign: 'right',
      fontFamily: fontFamilies.semiBold,
      fontSize: 13.5,
      lineHeight: 18,
    },
    trained: { width: 16 },
  });
