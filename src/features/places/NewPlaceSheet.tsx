import { useContext, useState, type ReactElement } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { PLACE_NAME_EMPTY, PLACE_NAME_MAX, placeNameError } from '@/domain/places';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { ToastLayer } from '@/ui/toast/ToastProvider';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';

type Props = {
  visible: boolean;
  /** The names in use: a repeated one is said on the sheet, which stays open. */
  takenNames: readonly string[];
  onSave: (name: string) => void;
  onClose: () => void;
};

/** A bottom sheet that asks only the name of a new place (mockup 40). It starts empty each time it opens. */
export function NewPlaceSheet({ visible, takenNames, onSave, onClose }: Props): ReactElement {
  const styles = useThemedStyles(createStyles);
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
      {/* Mounted only while open, so the field starts empty each time. */}
      {visible ? <Form takenNames={takenNames} onSave={onSave} onClose={onClose} /> : null}
      <ToastLayer />
    </Modal>
  );
}

function Form({ takenNames, onSave, onClose }: Omit<Props, 'visible'>) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState('');
  const keyboardHeight = useKeyboardHeight();
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const problem = placeNameError(name, takenNames);
  // Nothing is said for the empty field: "Salvar" just stays off.
  const error = problem !== null && problem !== PLACE_NAME_EMPTY ? problem : undefined;
  return (
    <View
      testID="new-place-sheet"
      style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset + keyboardHeight }]}
    >
      <AppText variant="heading" style={styles.title}>
        Novo local
      </AppText>
      <AppText variant="caption" color={colors.textMuted} style={styles.line}>
        Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.
      </AppText>
      <TextField
        label="Nome do local"
        value={name}
        onChangeText={setName}
        autoFocus
        maxLength={PLACE_NAME_MAX}
        error={error}
      />
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button label="Cancelar" variant="tonal" onPress={onClose} />
        </View>
        <View style={styles.button}>
          <Button
            label="Salvar"
            variant="primary"
            disabled={problem !== null}
            onPress={() => onSave(name)}
          />
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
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
    title: { marginBottom: spacing.xs },
    line: { marginBottom: spacing.lg },
    buttons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
    button: { flex: 1 },
  });
