import { Pressable, StyleSheet, View } from 'react-native';

import type { HistoryItem } from '@/db/repositories/workoutQueries';
import { shortWeekday } from '@/domain/planning/calendar';
import { formatWork } from '@/domain/analysis/work';
import { formatMinutes } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';

import { PlaceLine } from '../places/PlaceLine';

const SECOND_MS = 1000;

type Props = {
  item: HistoryItem;
  first?: boolean;
  last?: boolean;
  onPress: () => void;
};

/** One ended workout (mockup 96 Option 2): grouped inside a month surface1 card with surface0 date badge. */
export function HistoryRow({ item, first = false, last = false, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // Held, a cut name is shown whole (mockup 223).
  const whole = useCutFullText({ kind: 'routine', parts: item.titleParts });
  return (
    <Pressable
      testID={`history-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [
        styles.row,
        first && styles.first,
        last && styles.last,
        !last && styles.divider,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.day}>
        <AppText variant="number" style={styles.dayNumber}>
          {String(Number(item.date.slice(8, 10)))}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.weekday}>
          {shortWeekday(item.date)}
        </AppText>
      </View>
      <View style={styles.main}>
        <RoutineTitle
          testID={`history-title-${item.id}`}
          parts={item.titleParts}
          variant="body"
          numberOfLines={2}
          textStyle={styles.title}
          onCutChange={whole.onCutChange}
        />
        {item.timesKnown || item.status === 'incomplete' || item.placeName !== null ? (
          <View style={styles.meta}>
            {item.timesKnown ? (
              <View style={styles.metaItem}>
                <Icon name="clock" size={13} color={colors.textMuted} />
                <AppText variant="caption" color={colors.textMuted}>
                  {formatMinutes(item.durationMs / SECOND_MS)}
                </AppText>
              </View>
            ) : null}
            {item.status === 'incomplete' ? (
              <View style={styles.metaItem}>
                <Icon name="alert" size={13} color={colors.accent} />
                <AppText variant="caption" color={colors.accent}>
                  não concluído
                </AppText>
              </View>
            ) : null}
            {item.placeName === null ? null : <PlaceLine name={item.placeName} variant="caption" />}
          </View>
        ) : null}
      </View>
      <View style={styles.work}>
        <AppText variant="number" style={styles.workValue}>
          {formatWork(item.work)}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.workLabel}>
          trabalho
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: colors.surface1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: colors.line1,
    },
    first: {
      borderTopWidth: 1,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
    },
    last: {
      borderBottomWidth: 1,
      borderBottomLeftRadius: radius.xl,
      borderBottomRightRadius: radius.xl,
    },
    divider: {
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    pressed: { backgroundColor: colors.surface2 },
    day: {
      width: 40,
      height: 42,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayNumber: { fontSize: 17, lineHeight: 19 },
    weekday: { fontSize: 9.5, lineHeight: 12, textTransform: 'uppercase' },
    main: { flex: 1 },
    title: { fontFamily: fontFamilies.semiBold },
    meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2, marginTop: 3 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    work: { alignItems: 'flex-end' },
    workValue: { fontSize: 17, lineHeight: 19 },
    workLabel: { fontSize: 11, lineHeight: 15 },
  });
