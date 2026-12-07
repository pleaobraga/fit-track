import { useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { PERIOD_OPTIONS, type Period } from '@/domain/analysis/period';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ToastLayer } from '@/ui/toast/ToastProvider';

export type ExportScope = 'period' | 'all';

type Props = {
  visible: boolean;
  exerciseName: string;
  /** The period the screen shows. */
  period: Period;
  /** Whether the period has any set to export. */
  periodHasSets: boolean;
  onExport: (scope: ExportScope) => void;
  onClose: () => void;
};

function Radio({
  label,
  checked,
  disabled = false,
  onPress,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.radio, disabled && styles.off]}
    >
      <View style={[styles.dot, checked && styles.dotOn]}>
        {checked ? <View style={styles.dotFill} /> : null}
      </View>
      <AppText variant="body" style={styles.radioLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * The sheet "Exportar <exercício>" (mockup 31, frame 2): the period the screen shows or the whole
 * history. It opens on the period; with no sets in it (or with the screen already showing
 * everything) only the whole history can be chosen.
 */
export function ExportSheet({
  visible,
  exerciseName,
  period,
  periodHasSets,
  onExport,
  onClose,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // The Android navigation bar: the sheet's own space stays above it, as in `OptionSheet`.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  // What the user touched; left empty, the sheet is on its default, and it is emptied when the
  // sheet closes, so each opening starts on the default again.
  const [picked, setPicked] = useState<ExportScope | null>(null);
  const showPeriod = period !== 'all';
  const scope: ExportScope = showPeriod && periodHasSets ? (picked ?? 'period') : 'all';
  const periodLabel = PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? '';

  const close = () => {
    setPicked(null);
    onClose();
  };
  const exportScope = () => {
    setPicked(null);
    onExport(scope);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityLabel="Fechar"
          accessibilityRole="button"
          onPress={close}
          style={styles.dim}
        />
        <View
          testID="export-sheet"
          style={[styles.sheet, { paddingBottom: SHEET_BOTTOM + bottomInset }]}
          accessibilityViewIsModal
        >
          <AppText variant="title" style={styles.title}>
            {`Exportar ${exerciseName}`}
          </AppText>
          <View accessibilityRole="radiogroup" style={styles.choices}>
            {showPeriod ? (
              <Radio
                label={`O período da tela (${periodLabel})`}
                checked={scope === 'period'}
                disabled={!periodHasSets}
                onPress={() => setPicked('period')}
              />
            ) : null}
            <Radio
              label="Todo o histórico"
              checked={scope === 'all'}
              onPress={() => setPicked('all')}
            />
          </View>
          <AppText variant="label" color={colors.textMuted} style={styles.hint}>
            Um arquivo .csv com uma linha por série.
          </AppText>
          <View style={styles.actions}>
            <Button label="Exportar" icon="download" variant="primary" onPress={exportScope} />
            <Button label="Cancelar" variant="tonal" onPress={close} />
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
    choices: { marginTop: spacing.sm },
    // Mockup 31, ".v31-radio": 13 above and below, a line between the two choices.
    radio: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 48,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: colors.surface3,
    },
    off: { opacity: 0.4 },
    radioLabel: { flex: 1 },
    dot: {
      width: 20,
      height: 20,
      borderRadius: radius.full,
      borderWidth: 2,
      borderColor: colors.line3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotOn: { borderColor: colors.accent },
    dotFill: { width: 10, height: 10, borderRadius: radius.full, backgroundColor: colors.accent },
    hint: { marginTop: spacing.sm },
    actions: { gap: 10, marginTop: 18 },
  });
