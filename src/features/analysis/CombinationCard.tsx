import { Pressable, StyleSheet, View } from 'react-native';

import type { Combination } from '@/domain/analysis/simulator';
import { formatLoad } from '@/domain/load';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import type { SimulatorField } from './useSimulator';

type FieldKind = {
  field: SimulatorField;
  label: string;
  /** The weight of the column in the row of three fields: the load is wider (mockup 15, ".ins"). */
  grow: number;
};

const FIELDS: FieldKind[] = [
  { field: 'sets', label: 'Séries', grow: 1 },
  { field: 'reps', label: 'Repetições', grow: 1 },
  { field: 'loadGrams', label: 'Carga', grow: 1.2 },
];

type Props = {
  letter: string;
  combination: Combination;
  /** The work as the screen writes it ("885 kg"), the same one the sentence below compares. */
  work: string;
  /** The bar's length, 0 to 1. */
  fraction: number;
  /** "Remada curvada com barra, 26/11" when it was filled from an exercise. */
  source: string | null;
  /** With more than two combinations the card is smaller and can be removed (mockup 15, ".tight"). */
  tight: boolean;
  onRemove: (() => void) | null;
  /** The field with the number pad open, and the text typed on it. */
  editing: { field: SimulatorField; text: string } | null;
  onPressField: (field: SimulatorField) => void;
  onLayoutY: (y: number) => void;
};

function shown(field: SimulatorField, combination: Combination): string {
  return field === 'loadGrams' ? formatLoad(combination.loadGrams) : String(combination[field]);
}

/**
 * One combination of the simulator (mockup 09 frame 3, mockup 15 frames 1 and 2): its name and
 * work, the bar of its share of the biggest work, and the three numbers that a tap opens on the
 * number pad. The title and the work read as one: "Combinação A, 885 kg de trabalho"; the bar
 * is not announced, since the work says it.
 */
export function CombinationCard({
  letter,
  combination,
  work,
  fraction,
  source,
  tight,
  onRemove,
  editing,
  onPressField,
  onLayoutY,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // Alternate work/warm-up palette tones across combinations so A, B, C... are distinct at a glance (mockup 99).
  const letterIndex = Math.max(0, letter.charCodeAt(0) - 65);
  const useSecondaryTone = letterIndex % 2 === 1;
  const barColor = useSecondaryTone ? colors.warmup : colors.accent;
  const badgeBg = useSecondaryTone ? colors.warmupTile : colors.accentTile;

  return (
    <View
      onLayout={(event) => onLayoutY(event.nativeEvent.layout.y)}
      style={[styles.card, tight && styles.cardTight]}
    >
      <View style={[styles.header, onRemove !== null && styles.headerRemovable]}>
        <View
          accessible
          accessibilityLabel={`Combinação ${letter}, ${work} de trabalho`}
          style={styles.title}
        >
          <View style={styles.nameRow}>
            <View style={[styles.badge, { backgroundColor: badgeBg }]}>
              <AppText variant="label" color={barColor} style={styles.badgeText}>
                {letter}
              </AppText>
            </View>
            <AppText variant="number" style={[styles.name, tight && styles.nameTight]}>
              {`Combinação ${letter}`}
            </AppText>
          </View>
          <View style={styles.result}>
            <AppText variant="number" style={[styles.work, tight && styles.workTight]}>
              {work}
            </AppText>
            <AppText variant="caption" color={colors.textMuted} style={styles.workUnit}>
              de trabalho
            </AppText>
          </View>
        </View>
        {onRemove !== null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remover combinação ${letter}`}
            onPress={onRemove}
            hitSlop={10}
            style={({ pressed }) => [
              styles.remove,
              tight && styles.removeTight,
              pressed && styles.pressed,
            ]}
          >
            <Icon name="close" size={14} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {source !== null ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.source}>
          {source}
        </AppText>
      ) : null}
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={styles.track}
      >
        <View
          testID={`combination-bar-${letter}`}
          style={[
            styles.bar,
            { width: `${Math.min(1, Math.max(0, fraction)) * 100}%`, backgroundColor: barColor },
          ]}
        />
      </View>
      <View style={[styles.fields, tight && styles.fieldsTight]}>
        {FIELDS.map(({ field, label, grow }) => {
          const open = editing?.field === field;
          const value = shown(field, combination);
          const unit = field === 'loadGrams' ? ' kg' : '';
          const perSide = field === 'loadGrams' && combination.loadType === 'per_side';
          const name = perSide ? 'Carga de cada lado' : label;
          return (
            <Pressable
              key={field}
              accessibilityRole="button"
              accessibilityLabel={`${name} da combinação ${letter}, ${value}${unit}, toque para digitar`}
              onPress={() => onPressField(field)}
              style={[
                styles.field,
                { flex: grow },
                tight && styles.fieldTight,
                open && styles.fieldOpen,
              ]}
            >
              <AppText variant="caption" color={colors.textMuted} style={styles.fieldLabel}>
                {perSide ? 'Cada lado' : label}
              </AppText>
              <View style={styles.valueLine}>
                <AppText
                  variant="number"
                  numberOfLines={1}
                  style={[styles.value, tight && styles.valueTight]}
                >
                  {open ? editing.text : value}
                </AppText>
                {open ? <View style={styles.caret} /> : null}
                {field === 'loadGrams' ? (
                  <AppText variant="caption" color={colors.textMuted} style={styles.unit}>
                    kg
                  </AppText>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: 10,
      paddingTop: 12,
      paddingHorizontal: 13,
      paddingBottom: 13,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    cardTight: { marginTop: 8, paddingTop: 9, paddingBottom: 11 },
    header: { flexDirection: 'row', alignItems: 'center' },
    headerRemovable: { alignItems: 'center', gap: 6 },
    title: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
    badge: {
      width: 24,
      height: 24,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { fontFamily: fontFamilies.semiBold },
    name: { fontSize: 19, lineHeight: 22, flexShrink: 1 },
    nameTight: { fontSize: 18 },
    result: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
    work: { fontSize: 22, lineHeight: 26 },
    workTight: { fontSize: 20 },
    workUnit: { marginLeft: 4 },
    remove: {
      width: 28,
      height: 28,
      borderRadius: 9,
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderColor: colors.line1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    removeTight: { width: 24, height: 24, borderRadius: radius.sm },
    pressed: { opacity: 0.8 },
    source: { marginTop: 3 },
    track: {
      marginTop: 8,
      height: 6,
      borderRadius: radius.full,
      backgroundColor: colors.surface0,
      overflow: 'hidden',
    },
    bar: {
      height: '100%',
      borderRadius: radius.full,
    },
    fields: { flexDirection: 'row', gap: 8, marginTop: 10 },
    fieldsTight: { marginTop: 8 },
    field: {
      minHeight: 48,
      paddingVertical: 5,
      paddingHorizontal: 9,
      borderWidth: 1,
      borderColor: colors.line1,
      borderRadius: 10,
      backgroundColor: colors.surface0,
    },
    fieldTight: { paddingVertical: 3 },
    // The open field has a 2 dp border: the padding gives one back, so the box does not grow.
    fieldOpen: {
      borderWidth: 2,
      borderColor: colors.accent,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    fieldLabel: { fontSize: 11, lineHeight: 14 },
    valueLine: { flexDirection: 'row', alignItems: 'center' },
    value: {
      fontFamily: fontFamilies.condensedSemiBold,
      fontSize: 22,
      lineHeight: 26,
      flexShrink: 1,
    },
    valueTight: { fontSize: 20, lineHeight: 24 },
    caret: { width: 2, height: 20, marginLeft: 2, backgroundColor: colors.accent },
    unit: { marginLeft: 3, fontSize: 11 },
  });
