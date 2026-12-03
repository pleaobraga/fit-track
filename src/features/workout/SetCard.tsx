import { Pressable, StyleSheet, View } from 'react-native';

import type { LastTimeLine, ValueDiff } from '@/domain/workouts/lastTimeLine';
import type { SetKind } from '@/domain/workouts/types';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Segmented } from '@/ui/Segmented';

import { LoadTypeLine } from './LoadTypeLine';
import type { PadMode } from './numberPadInput';
import { StopwatchRunning, StopwatchStart } from './TimedSetSteps';
import type { LogSet } from './useLogSet';
import { ValueStepper } from './ValueStepper';

const KIND_OPTIONS: { value: SetKind; label: string }[] = [
  { value: 'warmup', label: 'Aquecimento' },
  { value: 'work', label: 'Trabalho' },
];

/** The colour of a kind of set: blue for the warm-up, yellow for the work. */
export function kindColor(kind: SetKind): string {
  return kind === 'warmup' ? colors.warmup : colors.accent;
}

/** The number pad open for one field: what is typed, and what its stepper buttons act on. */
export type Editing = {
  field: PadMode;
  text: string;
  /** The number the stepper buttons start from: the typed number, else the field's own. */
  value: number | null;
  /** The comparison with the last time, with the typed number in place of the field's own. */
  lastTime: LastTimeLine;
  onChange: (value: number) => void;
};

type Props = {
  logSet: LogSet;
  stepGrams: number;
  editing: Editing | null;
  onPressValue: (field: PadMode) => void;
  /** Opens the choice of how this set is measured: repetitions or time. */
  onPressMeasure: () => void;
  /** Opens the choice of how the load is written: the total weight or each side. */
  onPressLoadType: () => void;
};

/**
 * The set of the turn: its number and kind, and below them the numbers to write down. A set by
 * repetitions shows the load and the reps; a set by time goes in steps: the stopwatch (or the time
 * typed), then the time and the load. The button that does the next thing is at the foot of the
 * screen, not here.
 */
export function SetCard({
  logSet,
  stepGrams,
  editing,
  onPressValue,
  onPressMeasure,
  onPressLoadType,
}: Props) {
  const { kind } = logSet;
  const color = kindColor(kind);
  const timed = logSet.measure === 'time';
  // The steps of a timed set. Its time is not marked until the stopwatch stops or the typed time
  // is confirmed; until then the card holds only the time, with no load and nothing to save. The
  // choice of measure is not offered while the stopwatch runs or any number is being typed.
  const step =
    logSet.timedStep === 'start' && editing?.field === 'seconds' ? 'typing' : logSet.timedStep;
  // Neither the unit nor the load type changes in the middle of typing a number.
  const onPressUnit = editing ? undefined : onPressMeasure;
  const loadGrams = editing?.field === 'load' ? editing.value : logSet.loadGrams;
  // A done set under correction can be taken out of the workout, from under its numbers. Not
  // while the pad is open: the set would go and the pad would stay on a field of a set that is gone.
  const removable = logSet.mode === 'correct' && logSet.canRemove;
  // How each number differs from the same one last time: it hangs left of the number. The card's
  // own numbers, or the one being typed while the pad is open.
  const lastTime = editing ? editing.lastTime : logSet.lastTime;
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
      ) : step === 'typing' ? (
        <ValueStepper
          mode="seconds"
          value={editing?.value ?? null}
          stepGrams={stepGrams}
          editingText={editing?.text ?? ''}
          onChange={editing?.onChange ?? logSet.setSeconds}
          onPressValue={() => onPressValue('seconds')}
        />
      ) : (
        <>
          <View style={styles.fields}>
            <ValueStepper
              mode="load"
              value={loadGrams}
              stepGrams={stepGrams}
              editingText={editing?.field === 'load' ? editing.text : null}
              onChange={editing?.field === 'load' ? editing.onChange : logSet.setLoad}
              onPressValue={() => onPressValue('load')}
              diff={diffOf('load')}
              under={
                <LoadTypeLine
                  loadType={logSet.loadType}
                  loadGrams={loadGrams}
                  onPress={editing ? undefined : onPressLoadType}
                />
              }
            />
            {timed ? (
              <ValueStepper
                mode="seconds"
                value={editing?.field === 'seconds' ? editing.value : logSet.seconds}
                stepGrams={stepGrams}
                editingText={editing?.field === 'seconds' ? editing.text : null}
                onChange={
                  editing?.field === 'seconds'
                    ? editing.onChange
                    : (value) => {
                        if (!logSet.timeJustMarked()) logSet.setSeconds(value);
                      }
                }
                onPressValue={() => {
                  if (!logSet.timeJustMarked()) onPressValue('seconds');
                }}
                onPressUnit={onPressUnit}
                diff={diffOf('seconds')}
              />
            ) : (
              <ValueStepper
                mode="reps"
                value={editing?.field === 'reps' ? editing.value : logSet.reps}
                stepGrams={stepGrams}
                editingText={editing?.field === 'reps' ? editing.text : null}
                onChange={editing?.field === 'reps' ? editing.onChange : logSet.setReps}
                onPressValue={() => onPressValue('reps')}
                onPressUnit={onPressUnit}
                diff={diffOf('reps')}
              />
            )}
          </View>

          {logSet.mode === 'correct' && !editing ? (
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
  fields: { gap: spacing.xl },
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
