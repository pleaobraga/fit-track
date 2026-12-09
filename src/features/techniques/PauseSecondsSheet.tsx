import { useContext } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import {
  MAX_PAUSE_SECONDS,
  MIN_PAUSE_SECONDS,
  PAUSE_STEP_SECONDS,
} from '@/domain/techniques/catalog';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';
import { slopTo48 } from '@/ui/touch';

export type PauseRow = { key: string; label: string; caption?: string; seconds: number };

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string;
  rows: readonly PauseRow[];
  onChange: (key: string, seconds: number) => void;
  onClose: () => void;
  /** "Pronto", when it does more than close (Configurações saves there; the backdrop discards). */
  onDone?: () => void;
};

/**
 * The short pause in seconds, one row per technique, each with − and + in 5 s steps from 5 s to
 * 2 min, and "Pronto" (mockup 237 · opção 2). The set screen uses it with one row, for the set on the
 * card.
 */
export function PauseSecondsSheet({
  visible,
  title,
  subtitle,
  rows,
  onChange,
  onClose,
  onDone,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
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
      <View style={[styles.sheet, { paddingBottom: spacing.lg + bottomInset }]}>
        <AppText variant="heading" style={styles.title}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.textMuted} style={styles.subtitle}>
            {subtitle}
          </AppText>
        ) : null}
        <View style={styles.gap} />
        {rows.map((row) => (
          <View key={row.key} testID={`pause-row-${row.key}`} style={styles.row}>
            <View style={styles.text}>
              <AppText variant="body" style={styles.label}>
                {row.label}
              </AppText>
              {row.caption ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {row.caption}
                </AppText>
              ) : null}
            </View>
            <Step
              icon="minus"
              label={`Menos 5 segundos em ${row.label}`}
              disabled={row.seconds <= MIN_PAUSE_SECONDS}
              onPress={() => onChange(row.key, row.seconds - PAUSE_STEP_SECONDS)}
            />
            <View accessibilityLiveRegion="polite">
              <AppText variant="number" style={styles.value}>
                {`${row.seconds} s`}
              </AppText>
            </View>
            <Step
              icon="plus"
              label={`Mais 5 segundos em ${row.label}`}
              disabled={row.seconds >= MAX_PAUSE_SECONDS}
              onPress={() => onChange(row.key, row.seconds + PAUSE_STEP_SECONDS)}
            />
          </View>
        ))}
        <View style={styles.done}>
          <Button label="Pronto" variant="primary" onPress={onDone ?? onClose} />
        </View>
      </View>
      <ToastLayer />
    </Modal>
  );
}

function Step({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'minus' | 'plus';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon name={icon} size={16} color={colors.text} />
    </Pressable>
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
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    title: { fontSize: 18, lineHeight: 24 },
    subtitle: { marginTop: 2, fontSize: 12.5 },
    gap: { height: 8 },
    row: {
      height: 64,
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    text: { flex: 1, minWidth: 0 },
    label: { fontFamily: fontFamilies.medium, fontSize: 16, lineHeight: 22 },
    step: {
      width: 44,
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    value: { width: 54, textAlign: 'center', fontSize: 21 },
    pressed: { opacity: 0.78 },
    disabled: { opacity: 0.4 },
    done: { marginTop: 16 },
  });
