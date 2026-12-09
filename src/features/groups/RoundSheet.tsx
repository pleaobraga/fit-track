import { useContext, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';

export type RoundRow = {
  name: string;
  /** "Trab. 2 · 33,8 kg cada lado × 9": its set of this round, done or planned. */
  line: string | null;
  state: 'done' | 'now' | 'todo';
};

type Props = {
  visible: boolean;
  /** "Bi-set · volta 2 de 4". */
  title: string;
  rows: readonly RoundRow[];
  onPressRow: (index: number) => void;
  onSeparate: () => void;
  onClose: () => void;
};

/** The row height the sheet scrolls back by, so the exercise before the turn shows too. */
const ROW_HEIGHT = 58;

/**
 * The round of a group (mockup 231, Tela 6): what was done and what is left, one row per exercise
 * (a tap goes to it), and "Separar só neste treino", which undoes the group today with no question.
 * The sheet takes at most 80% of the screen and only the exercises scroll, names in up to two
 * lines; it opens scrolled to the exercise of the turn (mockup 244 · opção 2, Tela 4).
 */
export function RoundSheet({ visible, title, rows, onPressRow, onSeparate, onClose }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const [nowY, setNowY] = useState<number | null>(null);
  const scrolled = useRef(false);
  const nowIndex = rows.findIndex((row) => row.state === 'now');
  useEffect(() => {
    if (!visible) scrolled.current = false;
  }, [visible]);
  useEffect(() => {
    if (scrolled.current || nowY === null || viewport <= 0 || content <= viewport + 0.5) return;
    scrolled.current = true;
    scrollRef.current?.scrollTo({ y: Math.max(0, nowY - ROW_HEIGHT), animated: false });
  }, [nowY, viewport, content]);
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
        testID="round-sheet"
        style={[styles.sheet, { paddingBottom: spacing.lg + bottomInset }]}
      >
        <AppText variant="heading" style={styles.title}>
          {title}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.subtitle}>
          Uma série de cada exercício, sem descanso entre eles. O descanso vem no fim da volta.
        </AppText>
        <View style={styles.gap} />
        <ScrollView
          ref={scrollRef}
          testID="round-sheet-scroll"
          style={styles.list}
          bounces={false}
          showsVerticalScrollIndicator={false}
          onLayout={(event) => setViewport(event.nativeEvent.layout.height)}
          onContentSizeChange={(_, height) => setContent(height)}
        >
          {rows.map((row, index) => (
            <Pressable
              key={index}
              testID={`round-row-${index}`}
              accessibilityRole="button"
              accessibilityLabel={row.name}
              accessibilityHint={row.line ?? undefined}
              onPress={() => onPressRow(index)}
              onLayout={
                index === nowIndex ? (event) => setNowY(event.nativeEvent.layout.y) : undefined
              }
              style={({ pressed }) => [
                styles.row,
                index < rows.length - 1 && styles.rowLine,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.number}>
                <AppText variant="label" color={colors.warmup} style={styles.numberText}>
                  {String(index + 1)}
                </AppText>
              </View>
              <View style={styles.text}>
                <AppText variant="body" style={styles.name} numberOfLines={2}>
                  {row.name}
                </AppText>
                {row.line ? (
                  <AppText variant="caption" color={colors.textMuted} style={styles.line}>
                    {row.line}
                  </AppText>
                ) : null}
              </View>
              {row.state === 'done' ? (
                <Icon name="check" size={16} color={colors.warmup} testID={`round-done-${index}`} />
              ) : row.state === 'now' ? (
                <AppText variant="label" color={colors.workSet} style={styles.now}>
                  agora
                </AppText>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.gapSmall} />
        <Pressable
          accessibilityRole="button"
          onPress={onSeparate}
          style={({ pressed }) => [styles.separate, pressed && styles.pressed]}
        >
          <View style={styles.tile}>
            <Icon name="unlink" size={18} color={colors.textSecondary} />
          </View>
          <AppText variant="body" style={styles.separateText}>
            Separar só neste treino
          </AppText>
        </Pressable>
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
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    title: { fontSize: 18, lineHeight: 24 },
    subtitle: { marginTop: 2, fontSize: 12.5, lineHeight: 17 },
    gap: { height: 6 },
    gapSmall: { height: 8 },
    list: { flexShrink: 1 },
    // 58 dp, taller only when the name takes two lines (mockup 244 · opção 2).
    row: {
      minHeight: ROW_HEIGHT,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line1 },
    number: {
      width: 36,
      height: 36,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.warmupLine,
      backgroundColor: colors.warmupTile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    numberText: { fontFamily: fontFamilies.semiBold, fontSize: 15 },
    text: { flex: 1, minWidth: 0 },
    name: { fontFamily: fontFamilies.semiBold, fontSize: 15, lineHeight: 20 },
    line: { fontSize: 12, lineHeight: 16 },
    now: { fontFamily: fontFamilies.semiBold, fontSize: 12 },
    separate: {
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
    separateText: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 15.5 },
    pressed: { opacity: 0.78 },
  });
