import { StyleSheet, View } from 'react-native';

import {
  scoreWord,
  sleepDuration,
  stagesOf,
  type NightBar,
  type SleepNight,
  type Stage,
} from '@/domain/garmin/sleep';
import {
  NO_SLEEP_TONIGHT,
  NOT_ENOUGH_TO_CROSS,
  sleepCrossText,
  type SleepCross,
} from '@/domain/garmin/sleepCross';
import { formatTime } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import type { HistoryMetric } from '@/domain/garmin/history';

import { BodyCard, BodySection } from './BodySection';
import { NightBars, scoreColor } from './charts/NightBars';
import { stageColor, StageStrip } from './charts/StageStrip';
import { NumberWithIcon } from './NumberWithIcon';

export const STAGE_NAMES: Record<Stage, string> = {
  deep: 'Profundo',
  light: 'Leve',
  rem: 'REM',
  awake: 'Acordado',
};

type Props = {
  /** The night that ends today, or null. */
  tonight: SleepNight | null;
  bars: NightBar[];
  cross: SleepCross | null;
  /** Opens the history of the sleep. */
  onOpen?: (metric: HistoryMetric) => void;
};

/**
 * "Sono das últimas noites" (mockup 260 Tela 2 and Tela 4): this night with its stages, the
 * seven last nights, and how the work went after good and weak nights.
 */
export function SleepSection({ tonight, bars, cross, onOpen }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (tonight === null && bars.every((bar) => bar.hours === null)) return null;
  const stages = tonight ? stagesOf(tonight) : [];
  const word = tonight ? scoreWord(tonight.scoreKey) : null;

  return (
    <BodySection title="Sono das últimas noites">
      <BodyCard testID="sleep-card" onPress={onOpen ? () => onOpen('sleep') : undefined}>
        {tonight === null || tonight.sleepSeconds === null ? (
          <View style={styles.noSleep}>
            <Icon name="moon" size={16} color={colors.textMuted} />
            <AppText variant="body" color={colors.textSecondary} style={styles.noSleepText}>
              {NO_SLEEP_TONIGHT}
            </AppText>
          </View>
        ) : (
          <>
            <View style={styles.top}>
              <NumberWithIcon
                label="Esta noite"
                icon="moon"
                iconColor={colors.accent}
                value={sleepDuration(tonight.sleepSeconds)}
                size="medium"
              />
              {tonight.score === null ? null : (
                <NumberWithIcon
                  label="Nota"
                  icon="gauge"
                  iconColor={colors.warmup}
                  value={String(tonight.score)}
                  size="medium"
                  after={word ?? undefined}
                  afterColor={scoreColor(tonight.score, colors)}
                />
              )}
            </View>
            {stages.length > 0 ? (
              <>
                <StageStrip stages={stages} />
                {tonight.startedAt !== null && tonight.endedAt !== null ? (
                  <View style={styles.times}>
                    <AppText variant="caption" color={colors.textMuted} style={styles.time}>
                      {formatTime(tonight.startedAt)}
                    </AppText>
                    <AppText variant="caption" color={colors.textMuted} style={styles.time}>
                      {formatTime(tonight.endedAt)}
                    </AppText>
                  </View>
                ) : null}
                <View style={styles.legend}>
                  {stages.map((part) => (
                    <View key={part.stage} style={styles.legendItem}>
                      <View
                        style={[styles.swatch, { backgroundColor: stageColor(part.stage, colors) }]}
                      />
                      <AppText
                        variant="caption"
                        color={colors.textSecondary}
                        style={styles.legendName}
                      >
                        {STAGE_NAMES[part.stage]}
                      </AppText>
                      <AppText variant="caption" style={styles.legendValue}>
                        {sleepDuration(part.seconds)}
                      </AppText>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </>
        )}
        <View style={styles.weekHead}>
          <AppText variant="caption" color={colors.textMuted} style={styles.weekTitle}>
            Últimas 7 noites
          </AppText>
          <View style={styles.weekKey}>
            <Icon name="dumbbell" size={11} color={colors.textMuted} />
            <AppText variant="caption" color={colors.textMuted} style={styles.weekTitle}>
              dia de treino
            </AppText>
          </View>
        </View>
        <NightBars bars={bars} />
        <View style={styles.cross}>
          <Icon
            name={cross === null ? 'info' : 'dumbbell'}
            size={14}
            color={cross === null ? colors.textMuted : colors.accent}
          />
          <AppText variant="caption" color={colors.textSecondary} style={styles.crossText}>
            {cross === null ? (
              NOT_ENOUGH_TO_CROSS
            ) : (
              <CrossSentence cross={cross} strongColor={colors.text} />
            )}
          </AppText>
        </View>
      </BodyCard>
    </BodySection>
  );
}

function CrossSentence({ cross, strongColor }: { cross: SleepCross; strongColor: string }) {
  const text = sleepCrossText(cross);
  return (
    <>
      {text.before}
      <AppText
        variant="caption"
        color={strongColor}
        style={{ fontFamily: fontFamilies.semiBold, fontSize: 12.5, lineHeight: 17 }}
      >
        {text.strong}
      </AppText>
      {text.after}
    </>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    noSleep: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
    noSleepText: { flex: 1, fontSize: 13, lineHeight: 18 },
    top: { flexDirection: 'row', justifyContent: 'space-between' },
    times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    time: { fontSize: 11, lineHeight: 14 },
    legend: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 5, columnGap: 18, marginTop: 8 },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      width: '45%',
      flexGrow: 1,
    },
    swatch: { width: 9, height: 9, borderRadius: 3 },
    legendName: { fontSize: 12, lineHeight: 16 },
    legendValue: {
      marginLeft: 'auto',
      fontFamily: fontFamilies.semiBold,
      fontSize: 12.5,
      lineHeight: 16,
      color: colors.text,
    },
    weekHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    weekKey: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    weekTitle: { fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16 },
    cross: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    crossText: { flex: 1, fontSize: 12.5, lineHeight: 17 },
  });
