import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { EXTRAS } from '@/domain/techniques/catalog';
import type { Extra, ExtraKind } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import type { PartChip } from '../workout/useLogSet';

import {
  STRIP_GUTTER,
  stripHidden,
  stripOffsetFor,
  stripStep,
  type StripItem,
} from './stripLayout';

type Props = {
  /** The parts of the set; empty for a set with extras only. */
  chips: readonly PartChip[];
  extras: readonly Extra[];
  onPressPart?: (index: number) => void;
  onPressExtra?: (kind: ExtraKind) => void;
  /** The "+" at the end: one more part or an extra. */
  onPressAdd?: () => void;
};

/** The mark of a hidden side, as in the dumbbell bar; its touch reaches 48 dp. */
const MARK_HEIGHT = 24;
const MARK_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 } as const;

/**
 * The strip of the set card (mockups 224, 226 and 235 · Tela 4): one chip per part, "1ª parte" over
 * its number. A done part has the work tile and its number, with no ✓; the one on the card has the
 * work border; one still to do is recessed. Then one dashed chip per extra and the "+" chip.
 *
 * A chip never shrinks its number (mockup 241 · Tela 2): when the chips do not fit, the strip
 * scrolls, keeps the part on the card in view, and says how many chips are hidden at each side with
 * the "‹ N" / "N ›" marks of the dumbbell bar; a tap on a mark brings the next one in. When they
 * fit, they share the width as before.
 */
export function PartsStrip({ chips, extras, onPressPart, onPressExtra, onPressAdd }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const [layouts, setLayouts] = useState<Record<number, StripItem>>({});
  const total = chips.length + extras.length + 1;
  const items = Array.from({ length: total }, (_, index) => layouts[index]).filter(
    (item): item is StripItem => item !== undefined,
  );
  const measures = { offsetX, viewportWidth, items, contentWidth };
  const hidden = items.length === total ? stripHidden(measures) : { left: 0, right: 0 };
  const currentIndex = chips.findIndex((chip) => chip.state === 'current');
  const currentLayout = currentIndex >= 0 ? layouts[currentIndex] : undefined;

  const scrollTo = (x: number) => {
    scrollRef.current?.scrollTo({ x, animated: true });
    setOffsetX(x);
  };
  // The part on the card comes into view whenever it changes.
  useEffect(() => {
    if (viewportWidth <= 0 || currentLayout === undefined || contentWidth <= viewportWidth) return;
    const x = stripOffsetFor(
      { offsetX: 0, viewportWidth, contentWidth, items: [currentLayout] },
      0,
    );
    // The scroll events that follow move the marks.
    scrollRef.current?.scrollTo({ x, animated: true });
  }, [currentIndex, currentLayout, viewportWidth, contentWidth]);

  const place = (index: number) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setLayouts((known) =>
      known[index]?.x === x && known[index]?.width === width
        ? known
        : { ...known, [index]: { x, width } },
    );
  };
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setOffsetX(event.nativeEvent.contentOffset.x);

  return (
    <View
      testID="parts-strip"
      style={styles.viewport}
      onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={scrollRef}
        testID="parts-strip-scroll"
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onContentSizeChange={(width) => setContentWidth(width)}
        contentContainerStyle={styles.strip}
      >
        {chips.map((chip, index) => (
          <Pressable
            key={chip.label}
            onLayout={place(index)}
            testID={`part-chip-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`${chip.label}, ${chip.text}`}
            accessibilityState={{ selected: chip.state === 'current' }}
            onPress={() => onPressPart?.(index)}
            style={({ pressed }) => [
              styles.chip,
              chip.state === 'done' && styles.done,
              chip.state === 'current' && styles.current,
              chip.state === 'pending' && styles.pending,
              pressed && styles.pressed,
            ]}
          >
            <AppText
              variant="label"
              style={styles.label}
              color={chip.state === 'pending' ? colors.textMuted : colors.workSet}
              numberOfLines={1}
            >
              {chip.label}
            </AppText>
            <AppText
              variant="number"
              style={styles.number}
              color={chip.state === 'pending' ? colors.textMuted : colors.text}
              numberOfLines={1}
            >
              {chip.text}
            </AppText>
          </Pressable>
        ))}
        {extras.map((extra, extraIndex) => {
          const amount = extra.amount ?? extra.plannedAmount;
          // The isometric hold is seconds, with the unit (mockup 253 · opção 1).
          const held = extra.kind === 'isometric';
          const spoken =
            amount === null
              ? ''
              : held
                ? `, ${amount} ${amount === 1 ? 'segundo' : 'segundos'}`
                : `, ${amount}`;
          return (
            <Pressable
              key={extra.kind}
              onLayout={place(chips.length + extraIndex)}
              testID={`extra-chip-${extra.kind}`}
              accessibilityRole="button"
              accessibilityLabel={`${EXTRAS[extra.kind].name}${spoken}`}
              onPress={() => onPressExtra?.(extra.kind)}
              style={({ pressed }) => [styles.chip, styles.extra, pressed && styles.pressed]}
            >
              <AppText
                variant="label"
                style={styles.label}
                color={colors.workSetDim}
                numberOfLines={1}
              >
                {EXTRAS[extra.kind].word}
              </AppText>
              <AppText
                variant="number"
                style={styles.number}
                color={extra.amount === null ? colors.textMuted : colors.text}
                numberOfLines={1}
              >
                {amount === null ? '+' : `+${amount}`}
                {amount !== null && held ? (
                  <AppText variant="caption" style={styles.unit} color={colors.textMuted}>
                    {' s'}
                  </AppText>
                ) : null}
              </AppText>
            </Pressable>
          );
        })}
        <Pressable
          testID="parts-add"
          accessibilityRole="button"
          accessibilityLabel="Adicionar parte ou extra"
          onLayout={place(total - 1)}
          onPress={onPressAdd}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <Icon name="plus" size={16} color={colors.textSecondary} />
        </Pressable>
      </ScrollView>
      {hidden.left > 0 ? (
        <StripMark
          side="left"
          text={`‹ ${hidden.left}`}
          onPress={() => scrollTo(stripStep(measures, 'left'))}
        />
      ) : null}
      {hidden.right > 0 ? (
        <StripMark
          side="right"
          text={`${hidden.right} ›`}
          onPress={() => scrollTo(stripStep(measures, 'right'))}
        />
      ) : null}
    </View>
  );
}

/** The edge of a side with hidden chips: the next chip under a veil of the card, and its count. */
function StripMark({
  side,
  text,
  onPress,
}: {
  side: 'left' | 'right';
  text: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View
      testID={`parts-strip-edge-${side}`}
      pointerEvents="box-none"
      style={[styles.edge, side === 'left' ? { left: 0 } : { right: 0 }]}
    >
      <View pointerEvents="none" style={styles.veil} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={side === 'left' ? 'Partes anteriores' : 'Próximas partes'}
        hitSlop={MARK_HIT_SLOP}
        onPress={onPress}
        style={styles.mark}
      >
        <AppText variant="caption" color={colors.textSecondary} style={styles.markText}>
          {text}
        </AppText>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    viewport: { position: 'relative' },
    // Grows to the strip's width so the chips share it when they fit.
    strip: { flexGrow: 1, flexDirection: 'row', gap: 6 },
    chip: {
      flexGrow: 1,
      flexBasis: 'auto',
      minWidth: 56,
      height: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    done: { backgroundColor: colors.workSetTile, borderWidth: 1, borderColor: colors.workSetLine },
    current: { backgroundColor: colors.surface0, borderWidth: 1.5, borderColor: colors.workSet },
    pending: { backgroundColor: colors.surface0, borderWidth: 1, borderColor: colors.line1 },
    extra: {
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.workSetLine,
    },
    label: { fontFamily: fontFamilies.medium, fontSize: 11, lineHeight: 14 },
    number: { fontFamily: fontFamilies.condensedSemiBold, fontSize: 19, lineHeight: 22 },
    unit: { fontSize: 12 },
    add: {
      width: 40,
      height: 48,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.line2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.78 },
    edge: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: STRIP_GUTTER,
      alignItems: 'center',
      justifyContent: 'center',
    },
    veil: { ...StyleSheet.absoluteFill, backgroundColor: colors.surface1, opacity: 0.6 },
    mark: {
      height: MARK_HEIGHT,
      minWidth: MARK_HEIGHT,
      paddingHorizontal: 5,
      borderRadius: radius.full,
      backgroundColor: colors.surface3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markText: { fontSize: 11, lineHeight: 15 },
  });
