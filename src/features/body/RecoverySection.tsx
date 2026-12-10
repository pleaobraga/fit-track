import { Pressable, StyleSheet, View } from 'react-native';

import {
  afterWorkoutText,
  leftText,
  noRecoveryText,
  readyAtText,
  RECOVERY_CHECKED,
  recoveredSinceText,
  type Recovery,
} from '@/domain/garmin/recovery';
import { updatedText } from '@/domain/garmin/text';
import { diffWords, type Vital, type Vitals } from '@/domain/garmin/vitals';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { DiffTriangle } from '@/ui/DiffTriangle';
import { Icon, type IconName } from '@/ui/Icon';

import type { HistoryMetric } from '@/domain/garmin/history';

import { BodyCard, BodySection } from './BodySection';
import { Ring } from './charts/Ring';
import { Sparkline } from './charts/Sparkline';
import { NumberWithIcon } from './NumberWithIcon';

type Props = {
  recovery: Recovery;
  vitals: Vitals | null;
  now: number;
  /** Opens the history of a number. */
  onOpen?: (metric: HistoryMetric) => void;
  /** Whether the recovery time shows; off until it is checked against the watch. */
  showRecovery?: boolean;
};

/**
 * "Recuperação de hoje" (mockup 259 Tela 3 and Tela 5): the ring of what is left and the hour
 * it ends, then Body Battery, HRV and the resting heart rate with their last 7 days.
 */
export function RecoverySection({
  recovery,
  vitals,
  now,
  showRecovery = RECOVERY_CHECKED,
  onOpen,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (vitals === null && (!showRecovery || recovery.state === 'none')) return null;

  return (
    <BodySection title="Recuperação de hoje" first>
      {vitals?.late ? (
        <View style={styles.late} testID="vitals-late">
          <Icon name="refresh" size={15} color={colors.caution} />
          <AppText variant="caption" color={colors.textSecondary} style={styles.lateText}>
            {`Dados de ${vitals.readingAt === null ? lateDay(vitals.day, now) : updatedText(vitals.readingAt, now)}. O relógio ainda não mandou os de hoje ao Garmin Connect.`}
          </AppText>
        </View>
      ) : null}
      <BodyCard testID="recovery-card">
        {showRecovery ? (
          <Pressable
            testID="recovery-top"
            disabled={onOpen === undefined}
            onPress={() => onOpen?.('recovery')}
          >
            <RecoveryTop recovery={recovery} now={now} />
          </Pressable>
        ) : null}
        {vitals ? (
          <View style={[styles.tiles, showRecovery && styles.tilesBelow]}>
            <Tile
              label="Body Battery"
              icon="battery"
              color={colors.warmup}
              vital={vitals.bodyBattery}
              onPress={onOpen ? () => onOpen('body-battery') : undefined}
            />
            <Tile
              label="HRV"
              icon="activity"
              color={colors.accent}
              vital={vitals.hrv}
              unit="ms"
              onPress={onOpen ? () => onOpen('hrv') : undefined}
            />
            <Tile
              label="Repouso"
              icon="heart-pulse"
              color={colors.danger}
              vital={vitals.restingHr}
              unit="bpm"
              onPress={onOpen ? () => onOpen('resting') : undefined}
            />
          </View>
        ) : null}
      </BodyCard>
    </BodySection>
  );
}

/** "ontem" or "08/12" of a day with no reading time. */
function lateDay(day: string, now: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const text = updatedText(new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1, 12).getTime(), now);
  return text.split(',')[0] ?? day;
}

function RecoveryTop({ recovery, now }: { recovery: Recovery; now: number }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (recovery.state === 'none') {
    return (
      <AppText variant="caption" color={colors.textSecondary} style={styles.none}>
        {noRecoveryText(recovery.daysWithout)}
      </AppText>
    );
  }
  if (recovery.state === 'recovered') {
    return (
      <View style={styles.top}>
        <Ring fraction={1} color={colors.warmup} value="0 h" caption="faltam" />
        <View style={styles.topText}>
          <AppText variant="caption" color={colors.textMuted} style={styles.topLabel}>
            Recuperação
          </AppText>
          <View style={styles.topLine}>
            <Icon name="circle-check" size={18} color={colors.warmup} />
            <AppText variant="number" style={styles.recovered} numberOfLines={1}>
              Recuperado
            </AppText>
          </View>
          <AppText variant="caption" color={colors.textMuted} style={styles.topNote}>
            {recoveredSinceText(recovery.since, now)}
          </AppText>
        </View>
      </View>
    );
  }
  const ready = readyAtText(recovery.readyAt, now);
  return (
    <View style={styles.top}>
      <Ring
        fraction={recovery.fraction}
        color={colors.caution}
        value={leftText(recovery.leftMinutes)}
        caption="faltam"
      />
      <View style={styles.topText}>
        <AppText variant="caption" color={colors.textMuted} style={styles.topLabel}>
          Recuperado às
        </AppText>
        <View style={styles.topLine}>
          <Icon name="timer" size={18} color={colors.caution} />
          <AppText variant="number" style={styles.readyAt}>
            {ready.time}
          </AppText>
          <AppText variant="caption" color={colors.textSecondary} style={styles.readyDay}>
            {ready.day}
          </AppText>
        </View>
        <AppText variant="caption" color={colors.textMuted} style={styles.topNote}>
          {afterWorkoutText(recovery.endedAt, recovery.recoveryMinutes, now)}
        </AppText>
      </View>
    </View>
  );
}

function Tile({
  label,
  icon,
  color,
  vital,
  unit,
  onPress,
}: {
  label: string;
  icon: IconName;
  color: string;
  vital: Vital | null;
  unit?: string;
  onPress?: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      style={styles.tile}
      testID={`vital-${label}`}
      disabled={onPress === undefined}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <NumberWithIcon
        label={label}
        icon={icon}
        iconColor={color}
        value={vital === null ? '–' : String(vital.value)}
        unit={vital === null ? undefined : unit}
        note={
          vital === null ? undefined : (
            <View>
              <View style={styles.spark}>
                <Sparkline values={vital.series} color={color} />
              </View>
              <View style={styles.diff}>
                {vital.diff === 0 ? null : (
                  <DiffTriangle direction={vital.diff > 0 ? 'up' : 'down'} color={colors.warmup} />
                )}
                <AppText
                  variant="caption"
                  color={colors.textMuted}
                  style={styles.diffText}
                  numberOfLines={1}
                >
                  {diffWords(vital.diff)}
                </AppText>
              </View>
            </View>
          )
        }
      />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    late: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingVertical: 9,
      paddingHorizontal: 11,
      marginBottom: 8,
    },
    lateText: { flex: 1, fontSize: 12.5, lineHeight: 17 },
    top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    topText: { flex: 1 },
    topLabel: { fontFamily: fontFamilies.medium, fontSize: 12.5, lineHeight: 16 },
    topLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    readyAt: { fontSize: 32, lineHeight: 36, color: colors.text },
    readyDay: { fontFamily: fontFamilies.medium, fontSize: 13, lineHeight: 16, marginTop: 4 },
    recovered: { fontSize: 30, lineHeight: 34, color: colors.text, flexShrink: 1 },
    topNote: { fontSize: 12.5, lineHeight: 16, marginTop: 2 },
    none: { fontSize: 12.5, lineHeight: 17 },
    tiles: { flexDirection: 'row', gap: 8 },
    tilesBelow: { marginTop: 12 },
    tile: {
      flex: 1,
      minWidth: 0,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingTop: 8,
      paddingBottom: 8,
      paddingHorizontal: 9,
    },
    spark: { marginTop: 5 },
    diff: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    diffText: { fontSize: 11.5, lineHeight: 15 },
  });
