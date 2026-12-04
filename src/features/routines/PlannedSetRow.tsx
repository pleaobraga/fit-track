import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatLoad, parseLoad } from '@/domain/load';
import { LOAD_TYPE_WORDS, type LoadType } from '@/domain/loadType';
import { formatSetTime, type Measure } from '@/domain/measure';
import type { SetDraft } from '@/domain/routines/types';
import { digitsFromSeconds, secondsFromDigits } from '@/features/workout/numberPadInput';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { LoadTypeSelector } from '@/ui/LoadTypeSelector';
import { LOAD_TYPE_TITLES } from '@/ui/loadTypeOptions';

import type { SetPatch } from './routineDraftOps';
import { SetNumberField } from './SetNumberField';

type Props = {
  set: SetDraft;
  /** "Aquecimento 1", "Trabalho 2", ... */
  label: string;
  /** What the exercise is measured by: the second field plans repetitions or seconds. */
  measure: Measure;
  /** How the exercise's load is written: with "cada lado" the field says so to a screen reader. */
  loadType: LoadType;
  onChange: (patch: SetPatch) => void;
  onRemove: () => void;
};

const MAX_LOAD_LENGTH = 5;
const MAX_REPS_LENGTH = 3;
/** Digits of a time as it is typed (minutes and two-digit seconds) and characters of "99:59". */
const MAX_TIME_DIGITS = 4;
const MAX_CLOCK_LENGTH = 5;

/**
 * One planned set: the blue or yellow marker, the load, the repetitions (or the seconds, for an
 * exercise measured by time) and the X that removes it. Only the value of the exercise's own
 * measure is shown; the other one may be left over in the draft and stays untouched. The load keeps the text as typed ("62,5"), and the draft gets the grams whenever the text
 * is a valid load; while it is not, the draft stays as it was and the field shows the error.
 */
export function PlannedSetRow({ set, label, measure, loadType, onChange, onRemove }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // The text the user typed in the load field, kept only for this row's own set: the screen gives
  // the row a new key whenever the exercise or the number of sets changes, which drops the text.
  const [typed, setTyped] = useState<string | null>(null);

  const loadText = typed ?? (set.loadGrams === null ? '' : formatLoad(set.loadGrams));
  const loadInvalid = loadText.trim() !== '' && parseLoad(loadText) === null;

  const changeLoad = (text: string) => {
    setTyped(text);
    if (text.trim() === '') {
      onChange({ loadGrams: null });
      return;
    }
    const grams = parseLoad(text);
    if (grams !== null) onChange({ loadGrams: grams });
  };

  // The digits of the time while its field is edited; null when it is not, and it shows the clock.
  const [timeDigits, setTimeDigits] = useState<string | null>(null);

  const changeReps = (text: string) => {
    const digits = text.replace(/\D/g, '');
    onChange({ reps: digits === '' ? null : Number(digits) });
  };

  // The digits are read as a clock filled from the right, as on the number pad: "102" is 1:02.
  const changeTime = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, MAX_TIME_DIGITS);
    setTimeDigits(digits);
    onChange({ seconds: secondsFromDigits(digits) });
  };

  const seconds = set.seconds ?? null;
  const timeText = timeDigits ?? (seconds === null ? '' : formatSetTime(seconds));

  const markerBackground = set.kind === 'warmup' ? colors.warmupSetTile : colors.workSetTile;
  const markerBorder = set.kind === 'warmup' ? colors.warmupSet : colors.workSet;
  const markerTextColor = set.kind === 'warmup' ? colors.warmupSet : colors.workSet;
  return (
    <View style={styles.row}>
      <View
        style={[styles.marker, { backgroundColor: markerBackground, borderColor: markerBorder }]}
      >
        <AppText variant="label" color={markerTextColor} style={styles.markerText}>
          {label}
        </AppText>
      </View>
      <SetNumberField
        label={loadType === 'per_side' ? `Carga de cada lado do ${label}` : `Carga do ${label}`}
        value={loadText}
        onChangeText={changeLoad}
        keyboardType="decimal-pad"
        maxLength={MAX_LOAD_LENGTH}
        color={colors.text}
        suffix="kg"
        invalid={loadInvalid}
      />
      {measure === 'time' ? (
        <SetNumberField
          label={`Tempo do ${label}`}
          value={timeText}
          onChangeText={changeTime}
          onFocus={() => setTimeDigits(seconds === null ? '' : digitsFromSeconds(seconds))}
          onBlur={() => setTimeDigits(null)}
          keyboardType="number-pad"
          maxLength={timeDigits === null ? MAX_CLOCK_LENGTH : MAX_TIME_DIGITS}
          color={colors.reps}
          suffix="min"
          wide
          cursorAtEnd
        />
      ) : (
        <SetNumberField
          label={`Repetições do ${label}`}
          value={set.reps === null ? '' : String(set.reps)}
          onChangeText={changeReps}
          keyboardType="number-pad"
          maxLength={MAX_REPS_LENGTH}
          color={colors.reps}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remover ${label}`}
        onPress={onRemove}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
      >
        <Icon name="close" size={17} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

/**
 * The column titles above the rows, lined up with the marker, the two fields and the X. The title
 * of the load column is the selector of the load type: "Peso total" or "Cada lado", which opens
 * the choice.
 */
export function PlannedSetsColumns({
  measure,
  loadType,
  onPressLoadType,
  onPressMeasure,
}: {
  measure: Measure;
  loadType: LoadType;
  onPressLoadType: () => void;
  onPressMeasure: () => void;
}): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.columns}>
      <View style={styles.markerColumn}>
        <AppText variant="caption" color={colors.textMuted}>
          Tipo
        </AppText>
      </View>
      <View style={styles.fieldColumn}>
        <View style={styles.loadSelector}>
          <LoadTypeSelector
            compact
            text={LOAD_TYPE_TITLES[loadType]}
            accessibilityLabel={`Tipo de carga: ${LOAD_TYPE_WORDS[loadType]}`}
            onPress={onPressLoadType}
          />
        </View>
      </View>
      <View style={styles.fieldColumn}>
        <View style={styles.loadSelector}>
          <LoadTypeSelector
            compact
            text={measure === 'time' ? 'Tempo' : 'Repetições'}
            accessibilityLabel={`Medida: ${measure === 'time' ? 'tempo' : 'repetições'}`}
            onPress={onPressMeasure}
          />
        </View>
      </View>
      <View style={styles.removeColumn} />
    </View>
  );
}

const MARKER_WIDTH = 100;
const REMOVE_WIDTH = 44;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 7,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    marker: {
      width: MARKER_WIDTH,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      borderWidth: 1,
    },
    markerText: { fontFamily: fontFamilies.semiBold },
    remove: {
      width: REMOVE_WIDTH,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
    },
    pressed: { backgroundColor: colors.surface2 },
    columns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 8,
    },
    markerColumn: { width: MARKER_WIDTH },
    fieldColumn: { flex: 1, alignItems: 'center' },
    // A column is about 76 dp wide on a 360 dp screen and the selector is a little wider than that
    // with "Peso total": the negative margins let it take the gaps beside the column.
    loadSelector: { marginHorizontal: -spacing.xs },
    removeColumn: { width: REMOVE_WIDTH },
  });
