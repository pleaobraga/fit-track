import { Pressable, StyleSheet, View } from 'react-native';

import type { ExerciseListItem } from '@/db/repositories/exercises';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { HighlightedName } from './HighlightedName';
import type { PickerMode } from './pickerResult';

type Props = {
  item: ExerciseListItem;
  query: string;
  mode: PickerMode;
  checked: boolean;
  /** Already in the routine: shown, but it cannot be chosen. */
  disabled: boolean;
  /** The caption of a disabled row; defaults to the routine's "já está nesta ficha". */
  disabledNote?: string;
  onPress: () => void;
};

/** One exercise of the picker: name (matches marked), group tag and, to choose several, a check. */
export function PickerRow({
  item,
  query,
  mode,
  checked,
  disabled,
  disabledNote = 'já está nesta ficha',
  onPress,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      testID={`picker-row-${item.id}`}
      accessibilityRole={mode === 'multiple' && !disabled ? 'checkbox' : 'button'}
      accessibilityState={{ checked: mode === 'multiple' ? checked : undefined, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <HighlightedName name={item.name} query={query} dimmed={disabled} />
          <View style={disabled && styles.tagDimmed}>
            <Tag label={item.group.name} />
          </View>
        </View>
        {disabled ? (
          <AppText variant="caption" color={colors.textMuted}>
            {disabledNote}
          </AppText>
        ) : null}
      </View>
      {mode === 'multiple' && !disabled ? (
        <View testID={`picker-check-${item.id}`} style={[styles.check, checked && styles.checkOn]}>
          {checked ? <Icon name="check" size={14} color={colors.onAccent} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    pressed: { backgroundColor: colors.surface0 },
    text: { flex: 1, gap: 2 },
    nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
    tagDimmed: { opacity: 0.5 },
    check: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: colors.line3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkOn: { backgroundColor: colors.accentFill, borderColor: colors.accentFill },
  });
