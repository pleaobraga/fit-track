import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = {
  /** Names the field for screen readers, e.g. "Carga do Trabalho 1". */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  keyboardType: KeyboardTypeOptions;
  maxLength: number;
  /** The colour of the number: plain text for a load, the repetitions colour for repetitions. */
  color: string;
  /** Shown after the number, inside the field ("kg", "min"). */
  suffix?: string;
  /**
   * The number may be as wide as a time ("44:44") and the suffix is wider than "kg" ("min"): the
   * field gives the number more room and its text no longer follows a larger system font scale,
   * because the column is fixed and "44:44" leaves under 1 dp of slack at the normal size.
   */
  wide?: boolean;
  /**
   * While the field is focused the cursor stays at the end of the text, so what is typed goes on
   * from the right, as in a number filled from the right (a clock). Unset, the cursor is free.
   */
  cursorAtEnd?: boolean;
  /** Called as the field gains or loses the focus. */
  onFocus?: () => void;
  onBlur?: () => void;
  invalid?: boolean;
  /** False: the value is shown and cannot be typed (a set in parts, closed: "10+4+3"). */
  editable?: boolean;
  /** 40 dp high, for the rows of the parts of a set (mockup 228). */
  compact?: boolean;
  /** Muted text: a value that follows another (the load of a part in a same-load technique). */
  dim?: boolean;
};

/** 48 dp, the smallest touch: a text field has no slop, so it grows (validation point F). */
const FIELD_HEIGHT = 48;
// 1: the room of a wide field is fixed, so its text keeps the size it was measured at.
const WIDE_MAX_FONT_SCALE = 1;

/** A small centred number field of a planned set. */
export function SetNumberField({
  label,
  value,
  onChangeText,
  keyboardType,
  maxLength,
  color,
  suffix,
  wide = false,
  cursorAtEnd = false,
  onFocus,
  onBlur,
  invalid = false,
  editable = true,
  compact = false,
  dim = false,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <TextInput
        accessibilityLabel={label}
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        maxLength={maxLength}
        selection={focused && cursorAtEnd ? { start: value.length, end: value.length } : undefined}
        maxFontSizeMultiplier={wide ? WIDE_MAX_FONT_SCALE : undefined}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        style={[
          styles.input,
          { color: dim ? colors.textFaint : color },
          compact && styles.compact,
          suffix ? (wide ? styles.withWideSuffix : styles.withSuffix) : null,
          focused && styles.focused,
          invalid && styles.invalid,
        ]}
      />
      {suffix ? (
        <View pointerEvents="none" style={[styles.suffix, wide && styles.wideSuffix]}>
          <AppText
            variant="caption"
            color={colors.textMuted}
            maxFontSizeMultiplier={wide ? WIDE_MAX_FONT_SCALE : undefined}
          >
            {suffix}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    field: { flex: 1 },
    input: {
      height: FIELD_HEIGHT,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      fontFamily: fontFamilies.semiBold,
      fontSize: 16,
      textAlign: 'center',
    },
    // Room for the unit, so a long number still centres in the space that is left.
    withSuffix: { paddingRight: 22 },
    // "min" is 19,5 dp wide at 12 pt and the widest time, "44:44", 43,1 dp at 16 pt (Barlow SemiBold:
    // "4" 0,585 em, ":" 0,355 em; "99:59" is only 39,4 dp): in the 79 dp column of a 360 dp screen
    // (mockup 139) that leaves 47 dp for the number (79 - 2 border - 4 - 26 padding). The unit sits
    // closer to the edge and the left padding shrinks to keep the number centred in what is left.
    withWideSuffix: { paddingLeft: spacing.xs, paddingRight: 26 },
    compact: { height: 40, fontSize: 15 },
    focused: { borderColor: colors.accent },
    invalid: { borderColor: colors.danger },
    suffix: {
      position: 'absolute',
      right: spacing.sm,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
    },
    wideSuffix: { right: spacing.xs },
  });
