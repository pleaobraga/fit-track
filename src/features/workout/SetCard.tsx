import { Pressable, StyleSheet, View } from 'react-native';

import type { ValueDiff } from '@/domain/workouts/lastTimeLine';
import type { SetKind } from '@/domain/workouts/types';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Segmented } from '@/ui/Segmented';

import { LoadTypeLine } from './LoadTypeLine';
import type { PadMode } from './numberPadInput';
import { SetValue } from './SetValue';
import { StopwatchRunning, StopwatchStart } from './TimedSetSteps';
import type { LogSet } from './useLogSet';

const KIND_OPTIONS: { value: SetKind; label: string }[] = [
  { value: 'warmup', label: 'Aquecimento' },
  { value: 'work', label: 'Trabalho' },
];

/** The colour of a kind of set: blue for the warm-up, yellow for the work. */
export function kindColor(kind: SetKind): string {
  return kind === 'warmup' ? colors.warmup : colors.accent;
}

type Props = {
  logSet: LogSet;
  /** Opens the edit screen for one of the numbers. */
  onPressValue: (field: PadMode) => void;
  /** Opens the choice of how this set is measured: repetitions or time. */
  onPressMeasure: () => void;
  /** Opens the choice of how the load is written: the total weight or each side. */
  onPressLoadType: () => void;
};

/**
 * The set of the turn: its number and kind, and below them the numbers to write down, side by side
 * (mockup 71). A set by repetitions shows the load and the reps; a set by time goes in steps: the
 * stopwatch (or the time typed), then the time and the load. A press on a number opens the edit
 * screen, where it is typed or stepped; the button that does the next thing is at the foot of the
 * screen, not here.
 *
 * The fit at 360 x 699 dp (the S23) with the title, 3 sets and the table: mockup 71 measured the
 * whole card above the foot button, with the usual 16 under it, and 62 dp to spare with 42,5 and 12
 * and with 102,5 and 44:44; 41 with "cada lado" and its sum on a line of its own. The card here
 * has the dimensions of that mockup (header 34 in 16 of padding, a 20 line for the difference, the
 * 56 line of the number, 8 and the selector of 26 under the load, 20 under it), about 3 dp taller
 * on the load column; that was worked out on paper, not measured on a phone.
 */
export function SetCard({ logSet, onPressValue, onPressMeasure, onPressLoadType }: Props) {
  const { kind } = logSet;
  const color = kindColor(kind);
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
  const removeSelected = () => {
    if (logSet.selectedSetId !== null) logSet.removeSet(logSet.selectedSetId);
  };

  return (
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
            selectedColor={color}
            low
          />
        </View>
      </View>

      {step === 'start' ? (
        <StopwatchStart onType={() => onPressValue('seconds')} onPressUnit={onPressMeasure} />
      ) : step === 'running' ? (
        <StopwatchRunning color={color} elapsedSeconds={logSet.stopwatch.elapsedSeconds} />
      ) : (
        <>
          <View testID="set-fields" style={styles.fields}>
            <SetValue
              mode="load"
              value={logSet.loadGrams}
              onPressValue={() => onPressValue('load')}
              diff={diffOf('load')}
              under={
                <LoadTypeLine
                  loadType={logSet.loadType}
                  loadGrams={logSet.loadGrams}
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
              />
            )}
          </View>

          {logSet.mode === 'correct' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={removable ? undefined : { disabled: true }}
              disabled={!removable}
              onPress={removeSelected}
              style={[styles.remove, !removable && styles.removeDisabled]}
            >
              <Icon name="close" size={15} color={colors.danger} />
              <AppText variant="label" color={colors.danger} style={styles.removeLabel}>
                Remover série
              </AppText>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface1,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { fontFamily: fontFamilies.semiBold },
  kind: { flex: 1 },
  // The two numbers side by side, each in its half of the card, top-aligned.
  fields: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  remove: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: 2, // the card's gap of 16 plus this makes the 18 under the numbers
  },
  removeDisabled: { opacity: 0.4 },
  removeLabel: { fontFamily: fontFamilies.semiBold },
});
