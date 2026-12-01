import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { getSettings } from '@/db/repositories/settings';
import { formatLoad } from '@/domain/load';
import { describeSetCount } from '@/domain/workouts/progress';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';

import { NumberPad } from './NumberPad';
import { parsePadValue, pressKey, type PadKey, type PadMode } from './numberPadInput';
import { PlateBar } from './PlateBar';
import { SetCard, type Editing } from './SetCard';
import { useLogSet } from './useLogSet';

/** The number pad open for one field: what is typed, and whether the next key starts it over. */
type Pad = { field: PadMode; text: string; fresh: boolean };

/** A number as the pad shows it: "62,5" for a load, whole digits for repetitions. */
function padText(field: PadMode, value: number): string {
  return field === 'load' ? formatLoad(value) : String(value);
}

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** "4 séries: 1 aquec. + 3 trab." with each count in the colour of its kind. */
function SetCount({ sets }: { sets: { kind: 'warmup' | 'work' }[] }) {
  const [head = '', counts = ''] = describeSetCount(sets).split(': ');
  const parts = counts.split(' + ');
  return (
    <AppText variant="label" color={colors.textSecondary}>
      {`${head}: `}
      {parts.map((part, index) => (
        <AppText
          key={part}
          variant="label"
          color={part.endsWith('aquec.') ? colors.warmup : colors.accent}
        >
          {index > 0 ? ' + ' : ''}
          {part}
        </AppText>
      ))}
    </AppText>
  );
}

/**
 * The heart of the app: the set of the turn of one exercise, with its row of sets, the load and
 * the reps to write down, and the button that records them.
 */
export default function LogSetScreen() {
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[]; position?: string | string[] }>();
  const workoutId = firstParam(params.id);
  const position = Number(firstParam(params.position));
  const logSet = useLogSet(workoutId, position);
  const { exercise, workout } = logSet;
  const stepGrams = useMemo(() => getSettings(db).loadStepGrams, [db]);
  const [pad, setPad] = useState<Pad | null>(null);

  const padOpen = pad !== null;
  useFocusEffect(
    useCallback(() => {
      if (!padOpen) return undefined;
      // The hardware back button closes the pad without writing the number.
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setPad(null);
        return true;
      });
      return () => subscription.remove();
    }, [padOpen]),
  );

  // Not found (the workout, or an exercise at that position): there is nothing to record.
  const missing = exercise === null;
  useEffect(() => {
    if (missing) router.back();
    // `router` may be a new object on every render; only the exercise being missing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (exercise === null || workout === null) {
    return <Screen>{null}</Screen>;
  }

  const openPad = (field: PadMode) => {
    const value = field === 'load' ? logSet.loadGrams : logSet.reps;
    setPad({ field, text: value === null ? '' : padText(field, value), fresh: true });
  };
  const pressPadKey = (key: PadKey) =>
    setPad((open) =>
      open
        ? { ...open, text: pressKey(open.text, key, open.field, open.fresh), fresh: false }
        : open,
    );
  const padValue = pad ? parsePadValue(pad.text, pad.field) : null;
  const confirmPad = () => {
    if (!pad || padValue === null) return;
    if (pad.field === 'load') logSet.setLoad(padValue);
    else logSet.setReps(padValue);
    setPad(null);
  };

  // While the pad is open, the stepper buttons of its field act on the number being typed, and
  // the next digit then starts over; nothing is written to the field until OK.
  const stepPad = (value: number) =>
    setPad((open) => (open ? { ...open, text: padText(open.field, value), fresh: true } : open));
  const editing: Editing | null = pad
    ? {
        field: pad.field,
        text: pad.text,
        value: padValue ?? (pad.field === 'load' ? logSet.loadGrams : logSet.reps),
        onChange: stepPad,
      }
    : null;
  const kindWord = logSet.kind === 'warmup' ? 'aquecimento' : 'trabalho';

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Resumo do treino"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
        >
          <Icon name="back" size={17} />
          <AppText variant="label">Resumo do treino</AppText>
        </Pressable>
      </View>

      <ScrollView style={styles.fill} keyboardShouldPersistTaps="handled">
        <View style={styles.heading}>
          {pad ? (
            <AppText variant="label" color={colors.textSecondary} style={styles.fill}>
              {`${exercise.exerciseName}, ${logSet.ordinal}ª série de ${kindWord}`}
            </AppText>
          ) : (
            <AppText variant="label" color={colors.textSecondary} style={styles.fill}>
              {`Exercício ${position + 1} de ${workout.exercises.length}`}
            </AppText>
          )}
          <Tag label={exercise.groupName} />
        </View>

        {pad ? null : (
          <>
            <AppText variant="title" numberOfLines={2}>
              {exercise.exerciseName}
            </AppText>
            <View style={styles.counts}>
              <View style={styles.fill}>
                <SetCount sets={exercise.sets} />
              </View>
              {logSet.canToggleLast ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    logSet.showLast ? 'Esconder a última vez' : 'Mostrar a última vez'
                  }
                  onPress={logSet.toggleLast}
                  style={[styles.toggle, logSet.showLast && styles.toggleOn]}
                >
                  <Icon
                    name="history"
                    size={18}
                    color={logSet.showLast ? colors.accent : colors.textMuted}
                  />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.bar}>
              <PlateBar
                items={logSet.items}
                size="large"
                lastLabel={logSet.lastLabel}
                onPressItem={logSet.pressItem}
              />
            </View>
          </>
        )}

        <View style={styles.card}>
          <SetCard logSet={logSet} stepGrams={stepGrams} editing={editing} onPressValue={openPad} />
        </View>
      </ScrollView>

      {pad ? (
        <View style={styles.pad}>
          <NumberPad
            mode={pad.field}
            canConfirm={padValue !== null}
            onKey={pressPadKey}
            onConfirm={confirmPad}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', paddingTop: spacing.md },
  summary: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  pressed: { backgroundColor: colors.surface2 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  counts: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  toggle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleOn: { borderColor: colors.accent },
  bar: { marginTop: spacing.sm, marginBottom: spacing.lg },
  card: { marginTop: spacing.md },
  // The pad runs to the edges of the screen, outside the padding of the screen itself.
  pad: { marginHorizontal: -spacing.xl, marginBottom: -spacing.xl },
});
