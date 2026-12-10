import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { formatTime } from '@/domain/dates';
import { averageOf, minOf, type Samples } from '@/domain/garmin/heartRate';
import {
  batteryGain,
  dayWorkoutText,
  fromToText,
  idealText,
  inIdeal,
  missedText,
  nightTitle,
  noScoreText,
  sharePercent,
} from '@/domain/garmin/night';
import { scoreWord, sleepDuration, stagesOf, type Stage } from '@/domain/garmin/sleep';
import { useReloadOnGarminChanged } from '@/garmin/garminEvents';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';

import { BodyCard, BodySection } from './BodySection';
import { HeartRateChart } from './charts/HeartRateChart';
import { scoreColor } from './charts/NightBars';
import { StageStrip, stageColor } from './charts/StageStrip';
import { getNight, type NightData } from './nightData';
import { NumberWithIcon } from './NumberWithIcon';
import { STAGE_NAMES } from './SleepSection';

const IDEALS: Record<
  Stage,
  | [
      'deepIdealLow' | 'lightIdealLow' | 'remIdealLow',
      'deepIdealHigh' | 'lightIdealHigh' | 'remIdealHigh',
    ]
  | null
> = {
  deep: ['deepIdealLow', 'deepIdealHigh'],
  light: ['lightIdealLow', 'lightIdealHigh'],
  rem: ['remIdealLow', 'remIdealHigh'],
  awake: null,
};

function useNight(date: string | undefined): NightData | null {
  const db = useDb();
  const [readAt, setReadAt] = useState(0);
  const reload = useCallback(() => setReadAt((value) => value + 1), []);
  useReloadOnGarminChanged(reload);
  useFocusEffect(reload);
  return useMemo(
    () => (date === undefined ? null : getNight(db, date)),
    // `readAt` only asks for a new read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, date, readAt],
  );
}

/**
 * The whole night (mockup 267 Telas 1, 2 and 4): how long and how well he slept, the stages
 * against their ideal range, the heart rate of the night, the numbers of the night, the sleep
 * Garmin asked for, and the workout of that day.
 */
export default function NightScreen() {
  const router = useRouter();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const styles = useThemedStyles(createStyles);
  const data = useNight(date);

  // An unknown night goes back, once, as a missing exercise does.
  const left = useRef(false);
  const missing = data === null;
  useEffect(() => {
    if (!missing || left.current) return;
    left.current = true;
    router.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (data === null || date === undefined) return null;
  return (
    <Screen>
      <TopBar title={nightTitle(date)} onBack={() => router.back()} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <NightBody data={data} />
      </ScrollView>
    </Screen>
  );
}

function NightBody({ data }: { data: NightData }) {
  const router = useRouter();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { night, samples, workout } = data;
  const scored = night.score !== null;

  return (
    <View style={styles.body}>
      {scored ? <SleepCard data={data} /> : null}
      {!scored && night.sleepSeconds !== null ? (
        <BodyCard testID="night-no-score">
          <View style={styles.noScore}>
            <Icon name="info" size={14} color={colors.textMuted} />
            <AppText variant="caption" color={colors.textSecondary} style={styles.noScoreText}>
              {noScoreText(night.sleepSeconds)}
            </AppText>
          </View>
        </BodyCard>
      ) : null}

      <HeartSection night={night} samples={samples} />

      {scored ? <DuringNight data={data} /> : null}

      {scored && night.sleepNeedMinutes !== null ? (
        <View style={styles.need} testID="night-need">
          <View style={styles.needTile}>
            <Icon name="bed" size={16} color={colors.accent} />
          </View>
          <View style={styles.needText}>
            <AppText variant="caption" color={colors.textSecondary} style={styles.needLabel}>
              Sono que o Garmin pediu
            </AppText>
            <View style={styles.needLine}>
              <AppText variant="body" style={styles.needValue}>
                {sleepDuration(night.sleepNeedMinutes * 60)}
              </AppText>
              {missedText(night.sleepSeconds, night.sleepNeedMinutes) === null ? null : (
                <AppText variant="caption" color={colors.textSecondary} style={styles.needMissed}>
                  {` · ${missedText(night.sleepSeconds, night.sleepNeedMinutes)}`}
                </AppText>
              )}
            </View>
          </View>
        </View>
      ) : null}

      {scored && workout !== null ? (
        <Pressable
          testID="night-workout"
          accessibilityRole="button"
          onPress={() => router.push(`/analysis/workout/${workout.id}`)}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        >
          <Icon name="dumbbell" size={15} color={colors.accent} />
          <AppText variant="body" color={colors.accent} style={styles.linkText} numberOfLines={1}>
            {dayWorkoutText(workout.title, workout.startedAt, workout.timesKnown)}
          </AppText>
          <Icon name="chevron-right" size={16} color={colors.accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

function SleepCard({ data }: { data: NightData }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { night } = data;
  const stages = stagesOf(night);
  // Garmin's ideal ranges are shares of the time asleep, so every share is taken against it.
  const total = night.sleepSeconds ?? stages.reduce((sum, part) => sum + part.seconds, 0);
  const word = scoreWord(night.scoreKey);
  return (
    <BodyCard testID="night-sleep">
      <View style={styles.top}>
        {night.sleepSeconds === null ? (
          <View />
        ) : (
          <NumberWithIcon
            label="Dormiu"
            icon="moon"
            iconColor={colors.accent}
            value={sleepDuration(night.sleepSeconds)}
            size="medium"
          />
        )}
        {night.score === null ? null : (
          <NumberWithIcon
            label="Nota"
            icon="gauge"
            iconColor={colors.warmup}
            value={String(night.score)}
            size="medium"
            after={word ?? undefined}
            afterColor={scoreColor(night.score, colors)}
          />
        )}
      </View>
      {stages.length === 0 ? null : (
        <>
          <StageStrip stages={stages} />
          {night.startedAt !== null && night.endedAt !== null ? (
            <View style={styles.times}>
              <AppText variant="caption" color={colors.textMuted} style={styles.time}>
                {formatTime(night.startedAt)}
              </AppText>
              <AppText variant="caption" color={colors.textMuted} style={styles.time}>
                {formatTime(night.endedAt)}
              </AppText>
            </View>
          ) : null}
          <View style={styles.stages}>
            {stages.map((part) => {
              const percent = sharePercent(part.seconds, total);
              const keys = IDEALS[part.stage];
              const low = keys === null ? null : night[keys[0]];
              const high = keys === null ? null : night[keys[1]];
              const inside = inIdeal(percent, low, high);
              return (
                <View key={part.stage} style={styles.stage} testID={`night-stage-${part.stage}`}>
                  <View
                    style={[styles.swatch, { backgroundColor: stageColor(part.stage, colors) }]}
                  />
                  <AppText variant="body" style={styles.stageName} numberOfLines={1}>
                    {STAGE_NAMES[part.stage]}
                  </AppText>
                  <AppText variant="body" style={styles.stageTime}>
                    {sleepDuration(part.seconds)}
                  </AppText>
                  <AppText variant="body" color={colors.textSecondary} style={styles.stageShare}>
                    {`${percent}%`}
                  </AppText>
                  <AppText
                    variant="caption"
                    testID={`night-ideal-${part.stage}`}
                    color={inside === false ? colors.caution : colors.up}
                    style={styles.stageIdeal}
                  >
                    {idealText(low, high) ?? ''}
                  </AppText>
                </View>
              );
            })}
          </View>
        </>
      )}
    </BodyCard>
  );
}

function HeartSection({ night, samples }: { night: NightData['night']; samples: Samples | null }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const average = night.avgHr ?? (samples === null ? null : averageOf(samples));
  const minimum = samples === null ? null : minOf(samples);
  if (average === null && minimum === null) return null;
  const from = night.startedAt;
  const to = night.endedAt;
  const lowestAt =
    samples === null || minimum === null
      ? undefined
      : samples.startedAt + samples.values.indexOf(minimum) * samples.stepSeconds * 1000;
  return (
    <BodySection title="Batimento">
      <BodyCard testID="night-heart">
        <View style={styles.heartHead}>
          <AppText variant="body" style={styles.cardTitle}>
            Batimento da noite
          </AppText>
          <View style={styles.heartStats}>
            {average === null ? null : (
              <>
                <Icon name="heart-pulse" size={14} color={colors.danger} />
                <AppText variant="number" style={styles.heartValue}>
                  {String(average)}
                </AppText>
                <AppText variant="caption" color={colors.textMuted} style={styles.heartUnit}>
                  média
                </AppText>
              </>
            )}
            {minimum === null ? null : (
              <AppText variant="caption" color={colors.textMuted} style={styles.heartUnit}>
                {`${average === null ? '' : '· '}mín. ${minimum}`}
              </AppText>
            )}
          </View>
        </View>
        {samples !== null && from !== null && to !== null ? (
          <View style={styles.heartChart}>
            <HeartRateChart
              testID="night-heart-chart"
              samples={samples}
              from={from}
              to={to}
              height={84}
              bands={[]}
              grid
              times
              middleAt={lowestAt}
              fit
            />
          </View>
        ) : null}
      </BodyCard>
    </BodySection>
  );
}

function DuringNight({ data }: { data: NightData }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { night, day } = data;
  const blocks: ReactNode[] = [];
  if (day?.hrvLastNight != null) {
    blocks.push(
      <Block
        key="hrv"
        label="HRV da noite"
        icon="activity"
        color={colors.accent}
        value={String(day.hrvLastNight)}
        unit="ms"
        note={
          day.hrvBalancedLow === null || day.hrvBalancedUpper === null
            ? undefined
            : `seu normal ${day.hrvBalancedLow}–${day.hrvBalancedUpper}`
        }
      />,
    );
  }
  if (night.bodyBatteryStart !== null && night.bodyBatteryEnd !== null) {
    blocks.push(
      <Block
        key="battery"
        label="Body Battery"
        icon="battery"
        color={colors.warmup}
        value={batteryGain(night.bodyBatteryStart, night.bodyBatteryEnd)}
        note={fromToText(night.bodyBatteryStart, night.bodyBatteryEnd)}
      />,
    );
  }
  if (night.respirationAvg !== null) {
    blocks.push(
      <Block
        key="breath"
        label="Respiração"
        icon="wind"
        color={colors.accent}
        value={String(night.respirationAvg)}
        unit="rpm"
        note={
          night.respirationLow === null || night.respirationHigh === null
            ? undefined
            : fromToText(night.respirationLow, night.respirationHigh)
        }
      />,
    );
  }
  if (night.awakeCount !== null) {
    blocks.push(
      <Block
        key="awake"
        label="Acordou"
        icon="eye"
        color={colors.caution}
        value={String(night.awakeCount)}
        unit={night.awakeCount === 1 ? 'vez' : 'vezes'}
        note={
          night.awakeSeconds === null ? undefined : `${sleepDuration(night.awakeSeconds)} no total`
        }
      />,
    );
  }
  if (blocks.length === 0) return null;
  return (
    <BodySection title="Durante a noite">
      <View style={styles.grid} testID="night-during">
        {blocks}
      </View>
    </BodySection>
  );
}

function Block({
  label,
  icon,
  color,
  value,
  unit,
  note,
}: {
  label: string;
  icon: IconName;
  color: string;
  value: string;
  unit?: string;
  note?: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.block}>
      <NumberWithIcon
        label={label}
        icon={icon}
        iconColor={color}
        value={value}
        unit={unit}
        note={note}
      />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    scroll: { flex: 1 },
    scrollContent: { paddingBottom: spacing.xl },
    body: { gap: 4 },
    top: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
    times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    time: { fontSize: 10.5, lineHeight: 14 },
    stages: { marginTop: 10, gap: 2 },
    stage: { flexDirection: 'row', alignItems: 'center', minHeight: 30, gap: 8 },
    swatch: { width: 9, height: 9, borderRadius: 2 },
    stageName: { flex: 1, fontSize: 13.5, lineHeight: 18 },
    stageTime: {
      width: 52,
      textAlign: 'right',
      fontSize: 13.5,
      lineHeight: 18,
      fontFamily: fontFamilies.semiBold,
    },
    stageShare: { width: 38, textAlign: 'right', fontSize: 13, lineHeight: 18 },
    stageIdeal: { width: 74, textAlign: 'right', fontSize: 11, lineHeight: 15 },
    noScore: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
    noScoreText: { flex: 1, fontSize: 13, lineHeight: 18 },
    heartHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    cardTitle: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 19 },
    heartStats: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
    heartValue: { fontSize: 18, lineHeight: 22, color: colors.text },
    heartUnit: { fontSize: 11, lineHeight: 15 },
    heartChart: { marginTop: 10 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    block: {
      flexBasis: '47%',
      flexGrow: 1,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      padding: 10,
    },
    need: {
      marginTop: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      padding: 12,
    },
    needTile: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface0,
    },
    needText: { flex: 1 },
    needLabel: { fontSize: 12.5, lineHeight: 17 },
    needLine: { flexDirection: 'row', alignItems: 'baseline' },
    needValue: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 19 },
    needMissed: { fontSize: 12, lineHeight: 17 },
    link: {
      marginTop: 8,
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      paddingHorizontal: 14,
    },
    pressed: { backgroundColor: colors.surface2 },
    linkText: { flex: 1, fontFamily: fontFamilies.semiBold, fontSize: 13.5, lineHeight: 18 },
  });
