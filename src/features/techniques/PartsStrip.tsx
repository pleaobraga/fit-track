import { Pressable, StyleSheet, View } from 'react-native';

import { EXTRAS } from '@/domain/techniques/catalog';
import type { Extra, ExtraKind } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import type { PartChip } from '../workout/useLogSet';

type Props = {
  /** The parts of the set; empty for a set with extras only. */
  chips: readonly PartChip[];
  extras: readonly Extra[];
  onPressPart?: (index: number) => void;
  onPressExtra?: (kind: ExtraKind) => void;
  /** The "+" at the end: one more part or an extra. */
  onPressAdd?: () => void;
};

/**
 * The strip of the set card (mockups 224, 226 and 235 · Tela 4): one chip per part, "1ª parte" over
 * its number. A done part has the work tile and its number, with no ✓; the one on the card has the
 * work border; one still to do is recessed. Then one dashed chip per extra and the "+" chip.
 */
export function PartsStrip({ chips, extras, onPressPart, onPressExtra, onPressAdd }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="parts-strip" style={styles.strip}>
      {chips.map((chip, index) => (
        <Pressable
          key={chip.label}
          testID={`part-chip-${index}`}
          accessibilityRole="button"
          accessibilityLabel={`${chip.label}, ${chip.text}`}
          accessibilityState={{ selected: chip.state === 'current' }}
          onPress={() => onPressPart?.(index)}
          style={({ pressed }) => [
            styles.chip,
            chip.state === 'done' && styles.done,
            chip.state === 'current' && styles.current,
            chip.state === 'pending' && styles.pending,
            pressed && styles.pressed,
          ]}
        >
          <AppText
            variant="label"
            style={styles.label}
            color={chip.state === 'pending' ? colors.textMuted : colors.workSet}
            numberOfLines={1}
          >
            {chip.label}
          </AppText>
          <AppText
            variant="number"
            style={styles.number}
            color={chip.state === 'pending' ? colors.textMuted : colors.text}
            numberOfLines={1}
          >
            {chip.text}
          </AppText>
        </Pressable>
      ))}
      {extras.map((extra) => {
        const amount = extra.amount ?? extra.plannedAmount;
        return (
          <Pressable
            key={extra.kind}
            testID={`extra-chip-${extra.kind}`}
            accessibilityRole="button"
            accessibilityLabel={`${EXTRAS[extra.kind].name}${amount === null ? '' : `, ${amount}`}`}
            onPress={() => onPressExtra?.(extra.kind)}
            style={({ pressed }) => [styles.chip, styles.extra, pressed && styles.pressed]}
          >
            <AppText
              variant="label"
              style={styles.label}
              color={colors.workSetDim}
              numberOfLines={1}
            >
              {EXTRAS[extra.kind].word}
            </AppText>
            <AppText
              variant="number"
              style={styles.number}
              color={extra.amount === null ? colors.textMuted : colors.text}
              numberOfLines={1}
            >
              {amount === null ? '+' : `+${amount}`}
            </AppText>
          </Pressable>
        );
      })}
      <Pressable
        testID="parts-add"
        accessibilityRole="button"
        accessibilityLabel="Adicionar parte ou extra"
        onPress={onPressAdd}
        style={({ pressed }) => [styles.add, pressed && styles.pressed]}
      >
        <Icon name="plus" size={16} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    strip: { flexDirection: 'row', gap: 6, overflow: 'hidden' },
    chip: {
      flex: 1,
      minWidth: 0,
      height: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    done: { backgroundColor: colors.workSetTile, borderWidth: 1, borderColor: colors.workSetLine },
    current: { backgroundColor: colors.surface0, borderWidth: 1.5, borderColor: colors.workSet },
    pending: { backgroundColor: colors.surface0, borderWidth: 1, borderColor: colors.line1 },
    extra: {
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.workSetLine,
    },
    label: { fontFamily: fontFamilies.medium, fontSize: 11, lineHeight: 14 },
    number: { fontFamily: fontFamilies.condensedSemiBold, fontSize: 19, lineHeight: 22 },
    add: {
      width: 40,
      height: 48,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.line2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.78 },
  });
