import { useState, type ReactElement, type ReactNode } from 'react';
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
import { slopTo48 } from '@/ui/touch';

import type { SetPatch } from './routineDraftOps';
import { PartsRepsField } from './PartsRepsField';
import { SetNumberField } from './SetNumberField';

type Props = {
  set: SetDraft;
  /** "Aquecimento 1", "Trabalho 2", ...: the name a screen reader hears, in the fields and the X. */
  label: string;
  /** "Aquec. 1", "Trab. 2", ...: what the marker says, short so the fields have room (mockup 139). */
  shortLabel: string;
  /** What the exercise is measured by: the second field plans repetitions or seconds. */
  measure: Measure;
  /** How the exercise's load is written: with "cada lado" the field says so to a screen reader. */
  loadType: LoadType;
  onChange: (patch: SetPatch) => void;
  onRemove: () => void;
  /** A work set by repetitions: the marker gets a ⌄ and opens the technique sheet (mockup 229). */
  onPressMarker?: () => void;
  /** A set in parts, closed: the repetitions field shows this ("10+4+3") and is not typed in. */
  repsText?: string;
  /** With `repsText`: the planned total and the number of parts, shown when the sum does not fit. */
  repsTotal?: { total: number | null; parts: number };
  /** Under the row, inside its line: the technique of the set (mockup 228 · opção 3). */
  children?: ReactNode;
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
export function PlannedSetRow({
  set,
  label,
  shortLabel,
  measure,
  loadType,
  onChange,
  onRemove,
  onPressMarker,
  repsText,
  repsTotal,
  children,
}: Props) {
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
    <View style={styles.line}>
      <View style={styles.row}>
        <Pressable
          testID="planned-set-marker"
          accessibilityRole={onPressMarker ? 'button' : undefined}
          accessibilityLabel={onPressMarker ? `Técnica do ${label}` : undefined}
          disabled={!onPressMarker}
          hitSlop={onPressMarker ? slopTo48(36) : undefined}
          onPress={onPressMarker}
          style={[styles.marker, { backgroundColor: markerBackground, borderColor: markerBorder }]}
        >
          <AppText
            variant="label"
            color={markerTextColor}
            numberOfLines={1}
            style={styles.markerText}
          >
            {shortLabel}
          </AppText>
          {onPressMarker ? (
            <Icon name="chevron-down" size={11} color={markerTextColor} testID="marker-chevron" />
          ) : null}
        </Pressable>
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
        ) : repsText !== undefined ? (
          <PartsRepsField
            label={label}
            sum={repsText}
            total={repsTotal?.total ?? null}
            parts={repsTotal?.parts ?? 0}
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
          // Drawn 44 dp; the touch reaches 48 dp in the row's padding (validation point F).
          hitSlop={slopTo48(44)}
          onPress={onRemove}
          style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
        >
          <Icon name="close" size={17} color={colors.textFaint} />
        </Pressable>
      </View>
      {children}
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
    <View testID="planned-sets-columns" style={styles.columns}>
      <View style={styles.markerColumn}>
        <AppText variant="caption" color={colors.textMuted}>
          Tipo
        </AppText>
      </View>
      <View style={styles.fieldColumn}>
        <LoadTypeSelector
          compact
          text={LOAD_TYPE_TITLES[loadType]}
          accessibilityLabel={`Tipo de carga: ${LOAD_TYPE_WORDS[loadType]}`}
          onPress={onPressLoadType}
        />
      </View>
      <View style={styles.fieldColumn}>
        <LoadTypeSelector
          compact
          text={measure === 'time' ? 'Tempo' : 'Repetições'}
          accessibilityLabel={`Medida: ${measure === 'time' ? 'tempo' : 'repetições'}`}
          onPress={onPressMeasure}
        />
      </View>
      <View style={styles.removeColumn} />
    </View>
  );
}

// Mockup 139, option 1: "Aquec. 1" in 76 dp leaves 79 dp to each field on a 360 dp screen (320 of
// panel - 2 of border - 16 inside - 76 - 44 of the X - 3 gaps of 8), enough for "122,5 kg" and
// "10:00 min". With "Aquecimento 1" in 100 dp the fields had 67 dp and cut those numbers.
const MARKER_WIDTH = 76;
const REMOVE_WIDTH = 44;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    line: { borderBottomWidth: 1, borderBottomColor: colors.line1 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 7,
    },
    marker: {
      width: MARKER_WIDTH,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 3,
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
      // 48 dp, so the selectors' touch reaches 48 dp inside it (validation point F).
      minHeight: 48,
    },
    markerColumn: { width: MARKER_WIDTH },
    // As tall as the row, so the touch area of the selector (its own 29 dp plus the slop around it)
    // has the 48 dp of the row to spread over. "Repetições ⌄", the widest, is 3 dp wider than the
    // 79 dp column and takes 1,5 dp of each gap; the two selectors stay 6 dp apart.
    fieldColumn: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
    removeColumn: { width: REMOVE_WIDTH },
  });
