import { useContext } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from '../AppText';
import { Button } from '../Button';
import { RoutineTitle } from '../RoutineTitle';
import { Tag } from '../Tag';
import { ToastLayer } from '../toast/ToastProvider';
import type { FullText } from './FullTextProvider';

const KIND_LABEL: Record<FullText['kind'], string> = {
  exercise: 'EXERCÍCIO',
  routine: 'FICHA',
  place: 'LOCAL',
  group: 'GRUPO MUSCULAR',
  setting: 'AJUSTE DO APARELHO',
};

type Props = { text: FullText | null; onClose: () => void };

/** The whole of a name the screen cuts, in a sheet at the bottom (mockup 223 · Tela 2). */
export function FullTextSheet({ text, onClose }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  return (
    <Modal
      testID="full-text-modal"
      visible={text !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        testID="full-text-backdrop"
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.backdrop}
      />
      {text ? (
        <View
          testID="full-text-sheet"
          style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset }]}
        >
          <ScrollView testID="full-text-scroll" showsVerticalScrollIndicator={false}>
            <AppText variant="caption" color={colors.textMuted} style={styles.kind}>
              {KIND_LABEL[text.kind]}
            </AppText>
            {text.kind === 'routine' ? (
              <RoutineTitle parts={text.parts} variant="heading" style={styles.name} />
            ) : (
              <AppText variant="heading" selectable style={[styles.name, styles.nameText]}>
                {text.name}
              </AppText>
            )}
            {text.kind === 'exercise' && text.group ? (
              <View style={styles.tag}>
                <Tag label={text.group} whole />
              </View>
            ) : null}
            {text.kind === 'setting' && text.value ? (
              <AppText variant="body" color={colors.textSecondary} selectable style={styles.tag}>
                {text.value}
              </AppText>
            ) : null}
          </ScrollView>
          <View style={styles.close}>
            <Button label="Fechar" variant="tonal" onPress={onClose} />
          </View>
        </View>
      ) : null}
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
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    // In capitals like the section captions of the app.
    kind: { letterSpacing: 0.6, fontFamily: fontFamilies.semiBold },
    name: { marginTop: 6 },
    nameText: { fontFamily: fontFamilies.semiBold, fontSize: 19, lineHeight: 26 },
    tag: { marginTop: 10, alignSelf: 'flex-start' },
    close: { marginTop: 18 },
  });
