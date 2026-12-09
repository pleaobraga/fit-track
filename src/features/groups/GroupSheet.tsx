import { useContext } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { GROUP_KINDS, GROUPS } from '@/domain/techniques/catalog';
import type { GroupKind } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Chip } from '@/ui/Chip';
import { Icon, type IconName } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';

type Props = {
  visible: boolean;
  kind: GroupKind;
  /** "Face pull + Flexão de braço". */
  members: readonly string[];
  onKind: (kind: GroupKind) => void;
  onChangeMembers: () => void;
  onSeparate: () => void;
  onClose: () => void;
};

/**
 * The header of a group tapped (mockup 230, Tela 8): the seven names, "Mudar os exercícios do
 * grupo" and "Separar os exercícios" (no question: nothing is stored before "✓ Salvar").
 */
export function GroupSheet({
  visible,
  kind,
  members,
  onKind,
  onChangeMembers,
  onSeparate,
  onClose,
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
      <View
        testID="group-sheet"
        style={[styles.sheet, { paddingBottom: spacing.lg + bottomInset }]}
      >
        <AppText variant="heading" style={styles.title}>
          {GROUPS[kind].name}
        </AppText>
        <AppText
          variant="caption"
          color={colors.textMuted}
          style={styles.subtitle}
          numberOfLines={2}
        >
          {members.join(' + ')}
        </AppText>
        <AppText variant="label" color={colors.textMuted} style={styles.kicker}>
          NOME DO GRUPO
        </AppText>
        <View style={styles.names}>
          {GROUP_KINDS.map((item) => (
            <Chip
              key={item}
              label={GROUPS[item].name}
              selected={item === kind}
              onPress={() => onKind(item)}
            />
          ))}
        </View>
        <View style={styles.gap} />
        <Row icon="link" label="Mudar os exercícios do grupo" onPress={onChangeMembers} chevron />
        <Row icon="unlink" label="Separar os exercícios" onPress={onSeparate} danger />
      </View>
      <ToastLayer />
    </Modal>
  );
}

function Row({
  icon,
  label,
  onPress,
  chevron = false,
  danger = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  chevron?: boolean;
  danger?: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.tile, danger && styles.tileDanger]}>
        <Icon name={icon} size={18} color={danger ? colors.danger : colors.textSecondary} />
      </View>
      <AppText variant="body" color={danger ? colors.danger : colors.text} style={styles.rowText}>
        {label}
      </AppText>
      {chevron ? <Icon name="chevron-right" size={15} color={colors.textMuted} /> : null}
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
    subtitle: { marginTop: 2, fontSize: 12.5, lineHeight: 17 },
    kicker: {
      marginTop: 16,
      marginBottom: 8,
      fontFamily: fontFamilies.medium,
      fontSize: 11,
      letterSpacing: 0.6,
    },
    names: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    gap: { height: 14 },
    row: {
      height: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    tile: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileDanger: { backgroundColor: colors.dangerSurface },
    rowText: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 15.5 },
    pressed: { opacity: 0.78 },
  });
