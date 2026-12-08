import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { CutText } from '@/ui/CutText';
import { ReadWhole } from '@/ui/fullText/ReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';

type Props = {
  name: string;
  /** Present: the field is a selector, with the arrow. Absent: it only says the place. */
  onPress?: () => void;
};

/**
 * The place of a list outside a workout (mockups 202 and 203): drawn as the place field of "Conferir o
 * treino" (the turquoise pin tile and the name), with the arrow only when it can be changed.
 */
export function PlaceField({ name, onPress }: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // Cut, the name is shown whole on a long press of the selector, or a tap on it when the field
  // only says the place (mockup 223).
  const whole = useCutFullText({ kind: 'place', name });
  const nameText = (
    <CutText
      testID="place-field-name"
      variant="body"
      numberOfLines={1}
      style={styles.name}
      onCutChange={whole.onCutChange}
    >
      {name}
    </CutText>
  );
  const content = (
    <>
      <View style={styles.tile}>
        <Icon name="map-pin" size={16} color={colors.warmup} />
      </View>
      {onPress ? (
        <View style={styles.nameBox}>{nameText}</View>
      ) : (
        <ReadWhole open={whole.open} style={styles.nameBox}>
          {nameText}
        </ReadWhole>
      )}
      {onPress ? (
        <Icon name="chevron-down" size={16} color={colors.textMuted} testID="place-field-arrow" />
      ) : null}
    </>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`Local: ${name}`} style={styles.row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Local: ${name}, trocar`}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 48,
      paddingLeft: 7,
      paddingRight: spacing.md,
      borderWidth: 1,
      borderColor: colors.line1,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
    },
    pressed: { backgroundColor: colors.surface2 },
    tile: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.warmupTile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nameBox: { flex: 1 },
    name: { fontFamily: fontFamilies.semiBold },
  });
