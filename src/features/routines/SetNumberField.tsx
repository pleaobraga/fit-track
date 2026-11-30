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
  /** Shown after the number, inside the field ("kg"). */
  suffix?: string;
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
  invalid = false,
}: Props) {
  const [focused, setFocused] = useState(false);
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
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          { color },
          suffix ? styles.withSuffix : null,
          focused && styles.focused,
          invalid && styles.invalid,
        ]}
      />
      {suffix ? (
        <View pointerEvents="none" style={styles.suffix}>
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
  focused: { borderColor: colors.accent },
  invalid: { borderColor: colors.danger },
  suffix: { position: 'absolute', right: spacing.sm, top: 0, bottom: 0, justifyContent: 'center' },
});
