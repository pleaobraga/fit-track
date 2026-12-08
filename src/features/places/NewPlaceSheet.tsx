import { useContext, useState, type ReactElement } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { PLACE_NAME_EMPTY, PLACE_NAME_MAX, placeNameError } from '@/domain/places';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { TextField } from '@/ui/TextField';
import { ToastLayer } from '@/ui/toast/ToastProvider';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';

type Props = {
  visible: boolean;
  /** The names in use: a repeated one is said on the sheet, which stays open. */
  takenNames: readonly string[];
  onSave: (name: string) => void;
  onClose: () => void;
  /** Default 'Novo local'. */
  title?: string;
  /** Default 'Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.'; null: none. */
  message?: string | null;
  /** What the field starts with each time the sheet opens. Default ''. */
  initialName?: string;
  /** Draws "Apagar local" under the field; the sheet does not close by itself. */
  onDelete?: () => void;
};

/**
 * A bottom sheet that asks only the name of a place (mockup 40; with a title, the name and "Apagar local",
 * the one that renames a place, mockup 201 · 5). It starts from `initialName` each time it opens.
 */
export function NewPlaceSheet({ visible, onClose, ...rest }: Props): ReactElement {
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
      {visible ? <Form {...rest} onClose={onClose} /> : null}
      <ToastLayer />
    </Modal>
  );
}

function Form({
  takenNames,
  onSave,
  onClose,
  title = 'Novo local',
  message = 'Só o nome. As fichas, as cargas e os ajustes começam pelo padrão.',
  initialName = '',
  onDelete,
}: Omit<Props, 'visible'>) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState(initialName);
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
      <AppText variant="heading" style={message === null ? styles.titleAlone : styles.title}>
        {title}
      </AppText>
      {message !== null ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.line}>
          {message}
        </AppText>
      ) : null}
      <TextField
        label="Nome do local"
        value={name}
        onChangeText={setName}
        autoFocus
        maxLength={PLACE_NAME_MAX}
        error={error}
      />
      {onDelete ? (
        <Pressable
          accessibilityRole="button"
          onPress={onDelete}
          style={({ pressed }) => [styles.delete, pressed && styles.deletePressed]}
        >
          <Icon name="trash" size={18} color={colors.danger} />
          <AppText variant="body" color={colors.danger} style={styles.deleteLabel}>
            Apagar local
          </AppText>
        </Pressable>
      ) : null}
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
    titleAlone: { marginBottom: spacing.lg },
    delete: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 48,
      marginTop: spacing.sm,
      alignSelf: 'flex-start',
      paddingRight: spacing.md,
    },
    deletePressed: { opacity: 0.7 },
    deleteLabel: { fontFamily: fontFamilies.semiBold },
    line: { marginBottom: spacing.lg },
    buttons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
    button: { flex: 1 },
  });
