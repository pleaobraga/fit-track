import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatLoad, parseLoad } from '@/domain/load';
import { EXTRAS, PARTS } from '@/domain/techniques/catalog';
import { removePartAt, setExtraAmount, setPartValues, toggleExtra } from '@/domain/techniques/ops';
import { techniqueLine, ordinalPart } from '@/domain/techniques/text';
import type { ExtraKind, PauseDefaults, Technique } from '@/domain/techniques/types';
import { SetNumberField } from '@/features/routines/SetNumberField';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { slopTo48 } from '@/ui/touch';

type Props = {
  technique: Technique;
  /** "Trabalho 1": what a screen reader hears in the fields of the parts. */
  setLabel: string;
  pauseDefaults: PauseDefaults;
  open: boolean;
  onToggle: () => void;
  onChange: (technique: Technique) => void;
  /** "+ parte ou extra". */
  onAdd: () => void;
};

/**
 * The technique of a planned set, under its row (mockup 228 · opção 3): the technique line at the
 * left and "3 partes ⌄" at the right. Open, one row per part after the first (the first is the row
 * itself), each with its load and repetitions and a ✕; one row per extra with its amount and a ✕;
 * then "+ parte ou extra". In a same-load technique the load of the parts follows the first.
 */
export function PlannedParts({
  technique,
  setLabel,
  pauseDefaults,
  open,
  onToggle,
  onChange,
  onAdd,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const parts = technique.parts;
  const count = parts?.items.length ?? 0;
  const extras = technique.extras.length;
  const toggleText =
    count > 0
      ? `${count} ${count === 1 ? 'parte' : 'partes'}`
      : extras > 0
        ? `${extras} ${extras === 1 ? 'extra' : 'extras'}`
        : null;
  const sameLoad = parts ? PARTS[parts.kind].sameLoad : false;
  return (
    <View testID="planned-parts">
      <View style={styles.caption}>
        <AppText
          variant="caption"
          color={colors.textSecondary}
          style={styles.captionText}
          numberOfLines={1}
        >
          {techniqueLine(technique, pauseDefaults)}
        </AppText>
        {toggleText !== null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            hitSlop={slopTo48(22)}
            onPress={onToggle}
            style={styles.toggle}
          >
            <AppText variant="caption" color={colors.accent} style={styles.toggleText}>
              {toggleText}
            </AppText>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={12} color={colors.accent} />
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <>
          {parts?.items.slice(1).map((part, offset) => {
            const index = offset + 1;
            const name = `${ordinalPart(index)} do ${setLabel}`;
            return (
              <View
                key={`part-${count}-${index}`}
                style={styles.sub}
                testID={`planned-part-${index}`}
              >
                <AppText variant="caption" color={colors.textMuted} style={styles.label}>
                  {ordinalPart(index)}
                </AppText>
                <LoadField
                  label={`Carga da ${name}`}
                  grams={part.plannedLoadGrams}
                  follows={sameLoad}
                  onChange={(grams) =>
                    onChange(setPartValues(technique, index, { plannedLoadGrams: grams }))
                  }
                />
                <SetNumberField
                  label={`Repetições da ${name}`}
                  value={part.plannedReps === null ? '' : String(part.plannedReps)}
                  onChangeText={(text) => {
                    const digits = text.replace(/\D/g, '');
                    onChange(
                      setPartValues(technique, index, {
                        plannedReps: digits === '' ? null : Number(digits),
                      }),
                    );
                  }}
                  keyboardType="number-pad"
                  maxLength={3}
                  color={colors.reps}
                  compact
                />
                <Remove
                  label={`Remover a ${name}`}
                  onPress={() => onChange(removePartAt(technique, index))}
                />
              </View>
            );
          })}
          {technique.extras.map((extra) => (
            <View key={extra.kind} style={styles.sub} testID={`planned-extra-${extra.kind}`}>
              <AppText variant="caption" color={colors.workSetDim} style={styles.label}>
                {EXTRAS[extra.kind].word}
              </AppText>
              <View style={styles.blank} />
              <SetNumberField
                label={`${EXTRAS[extra.kind].name} do ${setLabel}`}
                value={extra.plannedAmount === null ? '' : String(extra.plannedAmount)}
                onChangeText={(text) => {
                  const digits = text.replace(/\D/g, '');
                  onChange(
                    setExtraAmount(
                      technique,
                      extra.kind,
                      'plannedAmount',
                      digits === '' ? null : Number(digits),
                    ) ?? technique,
                  );
                }}
                keyboardType="number-pad"
                maxLength={3}
                color={colors.reps}
                compact
              />
              <Remove
                label={`Remover ${EXTRAS[extra.kind].word} do ${setLabel}`}
                onPress={() => onChange(withoutExtra(technique, extra.kind))}
              />
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={onAdd}
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}
          >
            <Icon name="plus" size={13} color={colors.textSecondary} />
            <AppText variant="caption" color={colors.textSecondary} style={styles.addText}>
              parte ou extra
            </AppText>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

/** Takes an extra off; the technique keeps its parts and ways (an empty one stays for the caller). */
function withoutExtra(technique: Technique, kind: ExtraKind): Technique {
  return toggleExtra(technique, kind) ?? { parts: null, extras: [], ways: [] };
}

function LoadField({
  label,
  grams,
  follows,
  onChange,
}: {
  label: string;
  grams: number | null;
  follows: boolean;
  onChange: (grams: number | null) => void;
}) {
  const colors = useColors();
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? (grams === null ? '' : formatLoad(grams));
  return (
    <SetNumberField
      label={label}
      value={text}
      onChangeText={(next) => {
        setTyped(next);
        if (next.trim() === '') onChange(null);
        else {
          const parsed = parseLoad(next);
          if (parsed !== null) onChange(parsed);
        }
      }}
      keyboardType="decimal-pad"
      maxLength={5}
      color={colors.text}
      suffix="kg"
      invalid={text.trim() !== '' && parseLoad(text) === null}
      editable={!follows}
      dim={follows}
      compact
    />
  );
}

function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={slopTo48(40)}
      onPress={onPress}
      style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
    >
      <Icon name="close" size={14} color={colors.textMuted} />
    </Pressable>
  );
}

// The columns of the row above (PlannedSetRow): the 76 dp marker, two fields, the 44 dp ✕.
const LABEL_WIDTH = 76;
const REMOVE_WIDTH = 44;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    caption: {
      minHeight: 22,
      marginTop: -4,
      paddingLeft: 2,
      paddingRight: 4,
      paddingBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    captionText: { flex: 1, minWidth: 0, fontSize: 12 },
    toggle: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    toggleText: { fontFamily: fontFamilies.medium, fontSize: 12 },
    sub: { height: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    label: { width: LABEL_WIDTH, textAlign: 'right', paddingRight: 4, fontSize: 12 },
    blank: { flex: 1 },
    remove: {
      width: REMOVE_WIDTH,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
    },
    add: {
      height: 34,
      marginTop: 2,
      marginBottom: 8,
      marginLeft: LABEL_WIDTH + spacing.sm,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.line2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    addText: { fontFamily: fontFamilies.medium, fontSize: 12.5 },
    pressed: { opacity: 0.75 },
  });
