import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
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
  /** Called as the field gains or loses the focus. */
  onFocus?: () => void;
  onBlur?: () => void;
  invalid?: boolean;
};

const FIELD_HEIGHT = 44;

/** A small centred number field of a planned set. */
export function SetNumberField({
  label,
  value,
  onChangeText,
  keyboardType,
  maxLength,
  color,
  suffix,
  onFocus,
  onBlur,
  invalid = false,
}: Props) {
  const [focused, setFocused] = useState(false);
  const long = suffix !== undefined && suffix.length > 2;
  return (
    <View style={styles.field}>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        maxLength={maxLength}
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
          { color },
          suffix ? (long ? styles.withLongSuffix : styles.withSuffix) : null,
          focused && styles.focused,
          invalid && styles.invalid,
        ]}
      />
      {suffix ? (
        <View pointerEvents="none" style={[styles.suffix, long && styles.longSuffix]}>
          <AppText variant="caption" color={colors.textMuted}>
            {suffix}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1 },
  input: {
    height: FIELD_HEIGHT,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surface3,
    backgroundColor: colors.surface1,
    fontFamily: fontFamilies.semiBold,
    fontSize: 16,
    textAlign: 'center',
  },
  // Room for the unit, so a long number still centres in the space that is left.
  withSuffix: { paddingRight: 22 },
  // "min" is 19,5 dp wide at 12 pt and the longest time, "99:59", 39,8 dp at 16 pt (Barlow metrics):
  // in a 76 dp column on a 360 dp screen that leaves 44 dp for the number, so the unit sits closer
  // to the edge and the left padding shrinks to keep the number centred in what is left.
  withLongSuffix: { paddingLeft: spacing.xs, paddingRight: 26 },
  focused: { borderColor: colors.accent },
  invalid: { borderColor: colors.danger },
  suffix: { position: 'absolute', right: spacing.sm, top: 0, bottom: 0, justifyContent: 'center' },
  longSuffix: { right: spacing.xs },
});
