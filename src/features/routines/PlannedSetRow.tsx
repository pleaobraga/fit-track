import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatLoad, parseLoad } from '@/domain/load';
import { LOAD_TYPE_WORDS, type LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { SetDraft } from '@/domain/routines/types';
import { LoadTypeSelector } from '@/features/workout/LoadTypeLine';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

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
const MAX_SECONDS_LENGTH = 4;

/**
 * One planned set: the blue or yellow marker, the load, the repetitions (or the seconds, for an
 * exercise measured by time) and the X that removes it. Only the value of the exercise's own
 * measure is shown; the other one may be left over in the draft and stays untouched. The load keeps the text as typed ("62,5"), and the draft gets the grams whenever the text
 * is a valid load; while it is not, the draft stays as it was and the field shows the error.
 */
export function PlannedSetRow({ set, label, measure, loadType, onChange, onRemove }: Props) {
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

  const changeCount = (text: string) => {
    const digits = text.replace(/\D/g, '');
    const value = digits === '' ? null : Number(digits);
    onChange(measure === 'time' ? { seconds: value } : { reps: value });
  };

  const count = measure === 'time' ? (set.seconds ?? null) : set.reps;

  const markerColor = set.kind === 'warmup' ? colors.warmup : colors.accent;
  return (
    <View style={styles.row}>
      <View style={[styles.marker, { backgroundColor: markerColor }]}>
        <AppText variant="label" color={colors.background} style={styles.markerText}>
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
      <SetNumberField
        label={`${measure === 'time' ? 'Tempo' : 'Repetições'} do ${label}`}
        value={count === null ? '' : String(count)}
        onChangeText={changeCount}
        keyboardType="number-pad"
        maxLength={measure === 'time' ? MAX_SECONDS_LENGTH : MAX_REPS_LENGTH}
        color={colors.reps}
        suffix={measure === 'time' ? 's' : undefined}
      />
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
}: {
  measure: Measure;
  loadType: LoadType;
  onPressLoadType: () => void;
}): ReactElement {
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
        <AppText variant="caption" color={colors.textMuted}>
          {measure === 'time' ? 'Tempo' : 'Repetições'}
        </AppText>
      </View>
      <View style={styles.removeColumn} />
    </View>
  );
}

/** The title of the load column, as the sheet of the choice names the types. */
const LOAD_TYPE_TITLES: Record<LoadType, string> = { total: 'Peso total', per_side: 'Cada lado' };

const MARKER_WIDTH = 100;
const REMOVE_WIDTH = 44;

const styles = StyleSheet.create({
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
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  markerText: { fontFamily: fontFamilies.semiBold },
  remove: {
    width: REMOVE_WIDTH,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  pressed: { backgroundColor: colors.surface1 },
  columns: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  markerColumn: { width: MARKER_WIDTH },
  fieldColumn: { flex: 1, alignItems: 'center' },
  // A column is about 76 dp wide on a 360 dp screen and the selector is a little wider than that
  // with "Peso total": the negative margins let it take the gaps beside the column.
  loadSelector: { marginHorizontal: -spacing.xs },
  removeColumn: { width: REMOVE_WIDTH },
});
