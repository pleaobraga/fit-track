import { useContext } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { Button } from './Button';
import { Icon } from './Icon';

export type Option = { value: number; label: string };

type Props = {
  visible: boolean;
  title: string;
  options: Option[];
  value: number;
  onSelect: (value: number) => void;
  onClose: () => void;
};

/** A bottom sheet with a short list of choices. Picking one reports it right away. */
export function OptionSheet({ visible, title, options, value, onSelect, onClose }: Props) {
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset }]}>
        <AppText variant="heading" style={styles.title}>
          {title}
        </AppText>
        <View accessibilityRole="radiogroup">
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => onSelect(option.value)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <AppText
                  variant="body"
                  color={selected ? colors.accent : colors.text}
                  style={selected && styles.selectedText}
                >
                  {option.label}
                </AppText>
                {selected ? <Icon name="check" size={20} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.cancel}>
          <Button label="Cancelar" variant="tonal" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.surface1,
  },
  title: { marginBottom: spacing.sm },
  option: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.line1,
  },
  pressed: { backgroundColor: colors.surface2 },
  selectedText: { fontFamily: fontFamilies.semiBold },
  cancel: { marginTop: spacing.lg },
});
