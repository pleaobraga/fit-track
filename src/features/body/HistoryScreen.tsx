import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import {
  axisDates,
  isHistoryMetric,
  PERIODS,
  type HistoryMetric,
  type PeriodKey,
} from '@/domain/garmin/history';
import { useReloadOnWorkoutsChanged } from '@/features/workout/useWorkout';
import { useReloadOnGarminChanged } from '@/garmin/garminEvents';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { TopBar } from '@/ui/TopBar';

import { BodyCard, BodySection } from './BodySection';
import { BandLineChart } from './charts/BandLineChart';
import { StackedDayBars } from './charts/StackedDayBars';
import { getHistory, type HistoryData, type HistoryFigure, type HistoryRow } from './historyData';
import { NumberWithIcon } from './NumberWithIcon';

type Look = {
  title: string;
  icon: IconName;
  color: (colors: ColorPalette) => string;
  list: string;
};

const LOOKS: Record<HistoryMetric, Look> = {
  recovery: {
    title: 'Recuperação',
    icon: 'timer',
    color: (c) => c.caution,
    list: 'Treino a treino',
  },
  'body-battery': {
    title: 'Body Battery',
    icon: 'battery',
    color: (c) => c.warmup,
    list: 'Dia a dia',
  },
  hrv: { title: 'HRV', icon: 'activity', color: (c) => c.accent, list: 'Noite a noite' },
  resting: { title: 'Repouso', icon: 'heart-pulse', color: (c) => c.danger, list: 'Dia a dia' },
  sleep: { title: 'Sono', icon: 'moon', color: (c) => c.sleepLight, list: 'Noite a noite' },
  calories: { title: 'Calorias', icon: 'flame', color: (c) => c.caution, list: 'Dia a dia' },
};

function useHistory(metric: HistoryMetric | null, period: PeriodKey): HistoryData | null {
  const db = useDb();
  const [readAt, setReadAt] = useState(() => Date.now());
  const reload = useCallback(() => setReadAt(Date.now()), []);
  useReloadOnGarminChanged(reload);
  useReloadOnWorkoutsChanged(reload);
  useFocusEffect(reload);
  return useMemo(
    () => (metric === null ? null : getHistory(db, metric, period, readAt)),
    [db, metric, period, readAt],
  );
}

/**
 * The history of one watch number (mockup 266 Telas 1 and 2): the period, today's value and the
 * period's average, the chart with the training days under it, and the list newest first.
 */
export default function HistoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ metric?: string }>();
  const styles = useThemedStyles(createStyles);
  const metric =
    params.metric !== undefined && isHistoryMetric(params.metric) ? params.metric : null;
  const [period, setPeriod] = useState<PeriodKey>('30');
  const data = useHistory(metric, period);

  // An unknown number goes back, once, as a missing exercise does.
  const left = useRef(false);
  useEffect(() => {
    if (metric !== null || left.current) return;
    left.current = true;
    router.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metric]);

  if (metric === null || data === null) return null;
  return (
    <Screen>
      <TopBar title={LOOKS[metric].title} onBack={() => router.back()} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <HistoryBody metric={metric} data={data} period={period} onPeriod={setPeriod} />
      </ScrollView>
    </Screen>
  );
}

function HistoryBody({
  metric,
  data,
  period,
  onPeriod,
}: {
  metric: HistoryMetric;
  data: HistoryData;
  period: PeriodKey;
  onPeriod: (period: PeriodKey) => void;
}) {
  const router = useRouter();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const look = LOOKS[metric];
  const color = look.color(colors);
  const axis = axisDates(data.dates, data.today);
  const hasData = data.values.some((value) => value !== null);

  const open = (row: HistoryRow) => {
    if (row.workoutId !== null) router.push(`/analysis/workout/${row.workoutId}`);
    else if (row.night) router.push(`/body/night/${row.date}`);
  };

  return (
    <View style={styles.body}>
      <Segmented
        options={PERIODS.map((item) => ({ value: item.value, label: item.label }))}
        value={period}
        onChange={onPeriod}
      />
      <View style={styles.card} testID="history-card">
        <View style={styles.figures}>
          <Figure figure={data.first} icon={look.icon} color={color} testID="history-first" />
          <Figure
            figure={data.second}
            icon={metric === 'calories' ? 'dumbbell' : look.icon}
            color={metric === 'calories' ? colors.accent : color}
            testID="history-second"
            right
          />
        </View>
        {hasData ? (
          <View style={styles.chart}>
            {data.stacks === null ? (
              <BandLineChart
                values={data.values}
                trained={data.trained}
                band={data.band}
                color={color}
              />
            ) : (
              <StackedDayBars stacks={data.stacks} trained={data.trained} />
            )}
            <View style={styles.axis}>
              {axis.map((label, index) => (
                <AppText
                  key={`${label}${index}`}
                  variant="caption"
                  color={colors.textMuted}
                  style={styles.axisText}
                >
                  {label}
                </AppText>
              ))}
            </View>
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.tick, { backgroundColor: colors.textMuted }]} />
                <AppText variant="caption" color={colors.textMuted} style={styles.legendText}>
                  dia de treino
                </AppText>
              </View>
              {data.stacks === null ? null : (
                <View style={styles.legendRight}>
                  <View style={styles.legendItem}>
                    <View style={[styles.swatch, { backgroundColor: colors.caution }]} />
                    <AppText
                      variant="caption"
                      color={colors.textSecondary}
                      style={styles.legendText}
                    >
                      ativas
                    </AppText>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.swatch, { backgroundColor: colors.restingCalories }]} />
                    <AppText
                      variant="caption"
                      color={colors.textSecondary}
                      style={styles.legendText}
                    >
                      em repouso
                    </AppText>
                  </View>
                </View>
              )}
            </View>
          </View>
        ) : (
          <AppText variant="caption" color={colors.textSecondary} style={styles.empty}>
            Nenhum dado do relógio neste período.
          </AppText>
        )}
      </View>
      {data.rows.length === 0 ? null : (
        <BodySection title={look.list}>
          <BodyCard testID="history-list">
            {data.rows.map((row, index) => (
              <Row
                key={row.date + String(index)}
                row={row}
                first={index === 0}
                onPress={row.workoutId !== null || row.night ? () => open(row) : undefined}
              />
            ))}
          </BodyCard>
        </BodySection>
      )}
    </View>
  );
}

function Figure({
  figure,
  icon,
  color,
  testID,
  right = false,
}: {
  figure: HistoryFigure | null;
  icon: IconName;
  color: string;
  testID: string;
  right?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  if (figure === null) return <View style={styles.figure} />;
  return (
    <View style={[styles.figure, right && styles.figureRight]}>
      <NumberWithIcon
        testID={testID}
        label={figure.label}
        icon={icon}
        iconColor={color}
        value={figure.value}
        unit={figure.unit === '' ? undefined : figure.unit}
        size="medium"
      />
    </View>
  );
}

function Row({ row, first, onPress }: { row: HistoryRow; first: boolean; onPress?: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const content = (
    <>
      <AppText variant="body" style={styles.rowDay} numberOfLines={1}>
        {row.day}
      </AppText>
      <View style={styles.rowTrained}>
        {row.trained && row.workoutId === null ? (
          <Icon name="dumbbell" size={12} color={colors.textMuted} />
        ) : null}
      </View>
      <View style={styles.rowSpace} />
      <View style={styles.rowValue}>
        <AppText variant="number" style={styles.rowNumber} numberOfLines={1}>
          {row.value}
        </AppText>
        {row.unit === '' ? null : (
          <AppText variant="caption" color={colors.textMuted} style={styles.rowUnit}>
            {row.unit}
          </AppText>
        )}
      </View>
      <AppText
        variant="caption"
        color={row.noteCaution ? colors.caution : colors.textMuted}
        style={styles.rowNote}
        numberOfLines={1}
      >
        {row.note ?? ''}
      </AppText>
      {onPress ? <Icon name="chevron-right" size={14} color={colors.textMuted} /> : null}
    </>
  );
  const style = [styles.row, !first && styles.rowLine];
  return onPress ? (
    <Pressable
      testID={`history-row-${row.date}`}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  ) : (
    <View testID={`history-row-${row.date}`} style={style}>
      {content}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    scroll: { flex: 1 },
    scrollContent: { paddingBottom: spacing.xl },
    body: { gap: 12 },
    card: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      padding: 14,
    },
    figures: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
    figure: { flex: 1 },
    figureRight: { alignItems: 'flex-end' },
    chart: { marginTop: 18 },
    axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    axisText: { fontSize: 10.5, lineHeight: 14 },
    legend: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
    legendRight: { flexDirection: 'row', gap: 12, marginLeft: 'auto' },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendText: { fontSize: 11, lineHeight: 15 },
    tick: { width: 2, height: 9, borderRadius: 1 },
    swatch: { width: 9, height: 9, borderRadius: 2 },
    empty: { marginTop: 16, fontSize: 13, lineHeight: 18 },
    row: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
    },
    rowLine: { borderTopWidth: 1, borderTopColor: colors.line1 },
    pressed: { backgroundColor: colors.surface2 },
    // The number and the note keep their own width; the empty room sits between the day and
    // the number, so a long note never squeezes the number.
    rowDay: { width: 80, fontSize: 13.5, lineHeight: 18 },
    rowTrained: { width: 14, alignItems: 'center' },
    rowSpace: { flex: 1 },
    rowValue: { flexDirection: 'row', alignItems: 'baseline', gap: 3, flexShrink: 0 },
    rowNumber: {
      fontSize: 16,
      lineHeight: 20,
      fontFamily: fontFamilies.semiBold,
      color: colors.text,
    },
    rowUnit: { fontSize: 11, lineHeight: 15 },
    rowNote: { minWidth: 56, maxWidth: 92, textAlign: 'right', fontSize: 11.5, lineHeight: 15 },
  });
