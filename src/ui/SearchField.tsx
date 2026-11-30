import { StyleSheet, TextInput, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme/tokens';

import { Icon } from './Icon';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  autoFocus?: boolean;
};

export function SearchField({ value, onChangeText, placeholder, autoFocus }: Props) {
  return (
    <View style={styles.container}>
      <Icon name="search" size={17} color={colors.textMuted} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        autoFocus={autoFocus}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        returnKeyType="search"
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surface3,
    backgroundColor: colors.surface1,
  },
  input: { ...typography.body, flex: 1, paddingVertical: 0, color: colors.text },
});
