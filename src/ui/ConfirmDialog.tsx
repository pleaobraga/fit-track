import { useContext } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Button } from './Button';
import { ToastLayer } from './toast/ToastProvider';

type Props = {
  visible: boolean;
  title: string;
  /** Left out, the dialog is just the title and the two buttons. */
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // The Android navigation bar: the sheet's own space stays above it, as in `OptionSheet`.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityLabel={cancelLabel}
          accessibilityRole="button"
          onPress={onCancel}
          style={styles.dim}
        />
        <View
          testID="confirm-dialog-sheet"
          style={[styles.sheet, { paddingBottom: SHEET_BOTTOM + bottomInset }]}
          accessibilityViewIsModal
        >
          <AppText variant="title" style={styles.title}>
            {title}
          </AppText>
          {message === undefined ? null : (
            <AppText variant="body" color={colors.textSecondary} style={styles.message}>
              {message}
            </AppText>
          )}
          <View style={styles.actions}>
            <Button
              label={confirmLabel}
              variant={danger ? 'danger' : 'primary'}
              onPress={onConfirm}
            />
            <Button label={cancelLabel} variant="tonal" onPress={onCancel} />
          </View>
        </View>
      </View>
      <ToastLayer />
    </Modal>
  );
}

/** The sheet's own space under its last button; the Android bar's height is added to it. */
const SHEET_BOTTOM = 26;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    root: { flex: 1, justifyContent: 'flex-end' },
    // The dim layer is the background color at partial opacity, so no color literal is needed.
    dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.62 },
    sheet: {
      paddingHorizontal: spacing.xl,
      paddingTop: 22,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    title: { fontSize: 28, lineHeight: 32 },
    message: { marginTop: 10 },
    actions: { gap: 10, marginTop: spacing.lg },
  });
