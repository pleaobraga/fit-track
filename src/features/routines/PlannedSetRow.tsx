import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatLoad, parseLoad } from '@/domain/load';
import type { SetDraft } from '@/domain/routines/types';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { SetNumberField } from './SetNumberField';

type Props = {
  set: SetDraft;
  /** "Aquecimento 1", "Trabalho 2", ... */
  label: string;
  onChange: (patch: { loadGrams?: number | null; reps?: number | null }) => void;
  onRemove: () => void;
};

/** What the user typed in the load field, and the draft's load once that text was handled. */
type TypedLoad = { text: string; base: number | null };

const MAX_LOAD_LENGTH = 5;
const MAX_REPS_LENGTH = 3;

/**
 * One planned set: the blue or yellow marker, the load, the repetitions and the X that removes
 * it. The load keeps the text as typed ("62,5"), and the draft gets the grams whenever the text
 * is a valid load; while it is not, the draft stays as it was and the field shows the error.
 */
export function PlannedSetRow({ set, label, onChange, onRemove }: Props) {
  const [typed, setTyped] = useState<TypedLoad | null>(null);

  // The typed text only counts while the draft still holds what that text led to. Rows are
  // matched by position, so after a set is removed or added the text of another set can land
  // here: it no longer matches and the draft's own value is shown.
  const loadText =
    typed !== null && typed.base === set.loadGrams
      ? typed.text
      : set.loadGrams === null
        ? ''
        : formatLoad(set.loadGrams);
  const loadInvalid = loadText.trim() !== '' && parseLoad(loadText) === null;

  const changeLoad = (text: string) => {
    if (text.trim() === '') {
      setTyped({ text, base: null });
      onChange({ loadGrams: null });
      return;
    }
    const grams = parseLoad(text);
    if (grams === null) {
      setTyped({ text, base: set.loadGrams });
      return;
    }
    setTyped({ text, base: grams });
    onChange({ loadGrams: grams });
  };

  const changeReps = (text: string) => {
    const digits = text.replace(/\D/g, '');
    onChange({ reps: digits === '' ? null : Number(digits) });
  };

  const markerColor = set.kind === 'warmup' ? colors.warmup : colors.accent;
  return (
    <View style={styles.row}>
      <View style={[styles.marker, { backgroundColor: markerColor }]}>
        <AppText variant="label" color={colors.background} style={styles.markerText}>
          {label}
        </AppText>
      </View>
      <SetNumberField
        label={`Carga do ${label}`}
        value={loadText}
        onChangeText={changeLoad}
        keyboardType="decimal-pad"
        maxLength={MAX_LOAD_LENGTH}
        color={colors.text}
        suffix="kg"
        invalid={loadInvalid}
      />
      <SetNumberField
        label={`Repetições do ${label}`}
        value={set.reps === null ? '' : String(set.reps)}
        onChangeText={changeReps}
        keyboardType="number-pad"
        maxLength={MAX_REPS_LENGTH}
        color={colors.reps}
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

/** The column titles above the rows, lined up with the marker, the two fields and the X. */
export function PlannedSetsColumns() {
  return (
    <View style={styles.columns}>
      <View style={styles.markerColumn}>
        <AppText variant="caption" color={colors.textMuted}>
          Tipo
        </AppText>
      </View>
      <View style={styles.fieldColumn}>
        <AppText variant="caption" color={colors.textMuted}>
          Carga
        </AppText>
      </View>
      <View style={styles.fieldColumn}>
        <AppText variant="caption" color={colors.textMuted}>
          Repetições
        </AppText>
      </View>
      <View style={styles.removeColumn} />
    </View>
  );
}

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
  removeColumn: { width: REMOVE_WIDTH },
});
