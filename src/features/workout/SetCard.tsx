import { Pressable, StyleSheet, View } from 'react-native';

import { ordinalPart } from '@/domain/techniques/text';
import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import type { SetKind } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import {
  colors as defaultColors,
  fontFamilies,
  radius,
  spacing,
  type ColorPalette,
} from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Segmented } from '@/ui/Segmented';

import type { ExtraKind } from '@/domain/techniques/types';

import { PartsStrip } from '../techniques/PartsStrip';
import { PauseClock } from '../techniques/PauseClock';
import { TechniqueLine } from '../techniques/TechniqueLine';
import { LoadTypeLine } from './LoadTypeLine';
import type { PadMode } from './numberPadInput';
import { SetValue } from './SetValue';
import { StopwatchRunning, StopwatchStart } from './TimedSetSteps';
import type { LogSet } from './useLogSet';

const KIND_OPTIONS: { value: SetKind; label: string }[] = [
  { value: 'warmup', label: 'Aquecimento' },
  { value: 'work', label: 'Trabalho' },
];

/** The colour of a kind of set: warm-up vs work highlight. */
export function kindColor(kind: SetKind, palette: ColorPalette = defaultColors): string {
  return kind === 'warmup' ? palette.warmupSet : palette.workSet;
}

type Props = {
  logSet: LogSet;
  /** Opens the edit screen for one of the numbers. */
  onPressValue: (field: PadMode) => void;
  /** Opens the choice of how this set is measured: repetitions or time. */
  onPressMeasure: () => void;
  /** Opens the choice of how the load is written: the total weight or each side. */
  onPressLoadType: () => void;
  /** The technique of the set: its sheet, its pause, an extra's number and the strip's "+". */
  onPressTechnique?: () => void;
  onPressPause?: () => void;
  onPressExtra?: (kind: ExtraKind) => void;
  onPressAddPart?: () => void;
};

/**
 * The set of the turn: its number and kind, and below them two symmetrical tactile metric blocks
 * side by side (mockup 74). A set by repetitions shows the load and the reps; a set by time goes
 * in steps: the stopwatch (or the time typed), then the load and the time. Pressing a block opens
 * the edit screen, where the number is typed or stepped; the button that does the next thing is at
 * the foot of the screen, not here.
 *
 * The fit at 360 x 699 dp (the S23) with the title, 3 sets and the table: the card sits around
 * 228 dp tall (header 42 in 14 of padding, two 146 dp tactile blocks with micro-header, 46 pt
 * number, subline and 34 dp hairline footer), matching mockup 71's vertical budget with room to
 * spare above the foot button.
 */
export function SetCard({
  logSet,
  onPressValue,
  onPressMeasure,
  onPressLoadType,
  onPressTechnique,
  onPressPause,
  onPressExtra,
  onPressAddPart,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { kind } = logSet;
  const color = kindColor(kind, colors);
  const timed = logSet.measure === 'time';
  // The steps of a timed set. Its time is not marked until the stopwatch stops or the typed time
  // is confirmed; until then the card holds only the time, with no load and nothing to save. The
  // choice of measure is not offered while the stopwatch runs.
  const step = logSet.timedStep;
  // A done set under correction can be taken out of the workout, from under its numbers.
  const removable = logSet.mode === 'correct' && logSet.canRemove;
  // How each number differs from the same one last time: it sits over the number.
  const { lastTime } = logSet;
  const diffOf = (field: ValueDiff['field']): ValueDiff | null =>
    lastTime.diffs.find((diff) => diff.field === field) ?? null;
  const partName = logSet.parts ? ordinalPart(logSet.parts.index) : null;
  const removeSelected = () => {
    if (logSet.selectedSetId !== null) logSet.removeSet(logSet.selectedSetId);
  };

  return (
    <View>
      <View style={styles.card}>
        <View style={styles.header}>
          <AppText variant="heading" color={color} style={styles.title}>
            {`${logSet.ordinal}ª série`}
          </AppText>
          <View style={styles.kind}>
            <Segmented
              options={KIND_OPTIONS}
              value={kind}
              onChange={logSet.setKind}
              selectedTextColor={color}
              low
            />
          </View>
        </View>

        {logSet.technique ? (
          <>
            <TechniqueLine
              technique={logSet.technique}
              pauseSeconds={logSet.pauseSeconds}
              onPressTechnique={onPressTechnique}
              onPressPause={onPressPause}
            />
            {logSet.parts || logSet.technique.extras.length > 0 ? (
              <PartsStrip
                chips={logSet.parts?.chips ?? []}
                extras={logSet.technique.extras}
                onPressPart={logSet.choosePart}
                onPressExtra={onPressExtra}
                onPressAdd={onPressAddPart}
              />
            ) : null}
          </>
        ) : null}

        {logSet.pause ? (
          <PauseClock secondsLeft={logSet.pause.secondsLeft} next={logSet.pause.next} />
        ) : step === 'start' ? (
          <StopwatchStart onType={() => onPressValue('seconds')} onPressUnit={onPressMeasure} />
        ) : step === 'running' ? (
          <StopwatchRunning color={color} elapsedSeconds={logSet.stopwatch.elapsedSeconds} />
        ) : (
          <View testID="set-fields" style={styles.fields}>
            <SetValue
              mode="load"
              value={logSet.loadGrams}
              onPressValue={() => onPressValue('load')}
              diff={diffOf('load')}
              part={partName}
              under={
                <LoadTypeLine
                  loadType={logSet.loadType}
                  loadGrams={logSet.loadGrams}
                  accentColor={color}
                  onPress={onPressLoadType}
                />
              }
            />
            {timed ? (
              <SetValue
                mode="seconds"
                value={logSet.seconds}
                onPressValue={() => {
                  if (!logSet.timeJustMarked()) onPressValue('seconds');
                }}
                onPressUnit={onPressMeasure}
                diff={diffOf('seconds')}
              />
            ) : (
              <SetValue
                mode="reps"
                value={logSet.reps}
                onPressValue={() => onPressValue('reps')}
                onPressUnit={onPressMeasure}
                diff={diffOf('reps')}
                part={partName}
              />
            )}
          </View>
        )}
      </View>

      {step !== 'start' && step !== 'running' && logSet.mode === 'correct' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={removable ? undefined : { disabled: true }}
          disabled={!removable}
          hitSlop={{ top: 4, bottom: 4 }}
          onPress={removeSelected}
          style={({ pressed }) => [
            styles.remove,
            pressed && removable && styles.removePressed,
            !removable && styles.removeDisabled,
          ]}
        >
          <Icon name="close" size={15} color={colors.danger} />
          <AppText variant="label" color={colors.danger} style={styles.removeLabel}>
            Remover série
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      gap: 10,
      padding: 12,
      borderRadius: radius.xl,
      backgroundColor: colors.surface1,
      borderWidth: 1,
      borderColor: colors.line1,
    },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    title: { fontFamily: fontFamilies.semiBold },
    kind: { flex: 1 },
    // The two tactile metric blocks side by side, stretched to identical height.
    fields: { flexDirection: 'row', alignItems: 'stretch', gap: 10 },
    remove: {
      marginTop: 8,
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.dangerLine,
      backgroundColor: colors.dangerSurface,
    },
    removePressed: { opacity: 0.78 },
    removeDisabled: { opacity: 0.4 },
    removeLabel: { fontFamily: fontFamilies.semiBold },
  });
