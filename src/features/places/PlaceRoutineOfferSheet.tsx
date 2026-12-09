import { useContext, type ReactElement } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import type { PlaceRoutineOffer } from '@/db/repositories/placeRoutines';
import { changeRows, changesSentence, type ChangeRow } from '@/domain/routines/placeRoutine';
import { GROUPS } from '@/domain/techniques/catalog';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';

type Props = {
  visible: boolean;
  offer: PlaceRoutineOffer;
  onSave: () => void;
  /** "Agora não", the backdrop and the phone's back button. */
  onClose: () => void;
};

function spokenRow(row: ChangeRow): string {
  switch (row.kind) {
    case 'swap':
      return `Trocou ${row.from} por ${row.to}`;
    case 'removed':
      return `Tirou ${row.name}`;
    case 'added':
      return `Acrescentou ${row.name}`;
    case 'joined':
      return `Juntou em ${GROUPS[row.group.kind].name}: ${row.group.names.join(' e ')}`;
    case 'separated':
      return `Separou o ${GROUPS[row.group.kind].name}: ${row.group.names.join(' e ')}`;
    case 'order':
      return 'Outra ordem dos exercícios';
  }
}

/**
 * One change: a swap with the ⇄ icon, what left struck through in grey, " → " and what came in; a removal with
 * the red ✕ and its name struck through (mockup 208); an addition with the "+"; the new order with the grip.
 */
function OfferRow({ row }: { row: ChangeRow }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const icon =
    row.kind === 'swap'
      ? { name: 'swap' as const, color: colors.accent }
      : row.kind === 'removed'
        ? { name: 'close' as const, color: colors.danger }
        : row.kind === 'added'
          ? { name: 'plus' as const, color: colors.accent }
          : row.kind === 'joined'
            ? { name: 'link' as const, color: colors.warmup }
            : row.kind === 'separated'
              ? { name: 'unlink' as const, color: colors.warmup }
              : { name: 'grip' as const, color: colors.textMuted };
  return (
    <View
      testID={`offer-row-${row.kind}`}
      accessible
      accessibilityLabel={spokenRow(row)}
      style={styles.row}
    >
      <Icon name={icon.name} size={18} color={icon.color} testID={`offer-icon-${icon.name}`} />
      <AppText
        variant="body"
        style={styles.rowText}
        numberOfLines={row.kind === 'joined' || row.kind === 'separated' ? 1 : undefined}
      >
        {row.kind === 'joined' || row.kind === 'separated' ? (
          <>
            <AppText
              variant="body"
              color={row.kind === 'joined' ? colors.text : colors.textMuted}
              style={row.kind === 'joined' ? styles.came : styles.gone}
            >
              {GROUPS[row.group.kind].name}
            </AppText>
            <AppText variant="body" color={colors.textMuted}>
              {' · '}
            </AppText>
            <AppText
              variant="body"
              color={row.kind === 'joined' ? colors.textSecondary : colors.textMuted}
              style={row.kind === 'separated' ? styles.gone : undefined}
            >
              {row.group.names.join(' + ')}
            </AppText>
          </>
        ) : row.kind === 'swap' ? (
          <>
            <AppText variant="body" color={colors.textMuted} style={styles.gone}>
              {row.from}
            </AppText>
            <AppText variant="body" color={colors.accent}>
              {' → '}
            </AppText>
            <AppText variant="body" style={styles.came}>
              {row.to}
            </AppText>
          </>
        ) : row.kind === 'removed' ? (
          <AppText variant="body" color={colors.textMuted} style={styles.gone}>
            {row.name}
          </AppText>
        ) : row.kind === 'added' ? (
          <AppText variant="body" style={styles.came}>
            {row.name}
          </AppText>
        ) : (
          <AppText variant="body" color={colors.textSecondary}>
            Outra ordem dos exercícios
          </AppText>
        )}
      </AppText>
    </View>
  );
}

/**
 * "Salvar esta ficha para este local?" (mockups 204 · 3, 207 and 208), over the ended workout: what changed,
 * that it goes to this place only, one row per change, and "Agora não" / "✓ Salvar".
 */
export function PlaceRoutineOfferSheet({ visible, offer, onSave, onClose }: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const rows = changeRows(offer.changes);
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
        testID="offer-sheet"
        style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset }]}
      >
        <AppText variant="heading" style={styles.title}>
          Salvar esta ficha para este local?
        </AppText>
        <AppText variant="body" color={colors.textSecondary} style={styles.sentence}>
          {`${changesSentence(offer.changes)} Salvando, esta ficha passa a ser assim em ${offer.placeName}. A ficha padrão e os outros locais não mudam.`}
        </AppText>
        {/* The changes scroll inside the sheet; title, text and buttons stay (mockup 218). */}
        <ScrollView
          testID="offer-sheet-scroll"
          style={styles.list}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.rows}>
            {rows.map((row, index) => (
              <OfferRow key={`${row.kind}-${index}`} row={row} />
            ))}
          </View>
        </ScrollView>
        <View style={styles.buttons}>
          <View style={styles.button}>
            <Button label="Agora não" variant="tonal" onPress={onClose} />
          </View>
          <View style={styles.button}>
            <Button label="Salvar" variant="primary" icon="check" onPress={onSave} />
          </View>
        </View>
      </View>
      <ToastLayer />
    </Modal>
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
      maxHeight: '80%',
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    title: { marginBottom: spacing.sm },
    list: { flexShrink: 1 },
    sentence: { lineHeight: 21 },
    rows: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.line1 },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      minHeight: 48,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    rowText: { flex: 1 },
    gone: { textDecorationLine: 'line-through' },
    came: { fontFamily: fontFamilies.semiBold },
    buttons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
    button: { flex: 1 },
  });
