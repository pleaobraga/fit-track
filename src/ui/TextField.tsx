import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, typography, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  error?: string;
  autoFocus?: boolean;
  maxLength?: number;
  /**
   * The field grows with its text instead of scrolling it sideways (mockup 222 · option 1).
   * Enter closes the keyboard; line breaks are dropped.
   */
  grows?: boolean;
};

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  error,
  autoFocus,
  maxLength,
  grows = false,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={grows ? (text) => onChangeText(text.replace(/[\r\n]/g, '')) : onChangeText}
        multiline={grows || undefined}
        submitBehavior={grows ? 'blurAndSubmit' : undefined}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={keyboardType}
        autoFocus={autoFocus}
        maxLength={maxLength}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          grows && styles.grows,
          focused && styles.focused,
          error ? styles.invalid : null,
        ]}
      />
      {error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    field: { gap: 5 },
    input: {
      ...typography.body,
      height: 48,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      color: colors.text,
    },
    // As tall as the one-line field with one line, taller with more.
    grows: { height: undefined, minHeight: 48, paddingVertical: 10, textAlignVertical: 'center' },
    focused: { borderColor: colors.accent },
    invalid: { borderColor: colors.danger },
  });
