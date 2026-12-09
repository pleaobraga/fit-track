import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { SetNumberField } from './SetNumberField';

type Props = {
  /** "Trabalho 1": the name a screen reader hears. */
  label: string;
  /** The sum of the parts, as the closed line writes it ("10+4+3"). */
  sum: string;
  /** The planned repetitions of all the parts; null when none is planned. */
  total: number | null;
  parts: number;
};

/** The field's border and side padding (`SetNumberField`): what is left of its width for text. */
const FIELD_INSET = 2 + 2 * spacing.sm;

/**
 * The repetitions of a planned set in parts, closed (mockup 247 · Tela 3): the sum of the parts as
 * the field always showed it ("10+4+3"); when the sum does not fit the field, the total of the
 * planned repetitions and, under it, "em N partes". The sum is measured off screen on one line.
 */
export function PartsRepsField({ label, sum, total, parts }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [room, setRoom] = useState<number | null>(null);
  const [need, setNeed] = useState<number | null>(null);
  const tooWide = room !== null && need !== null && need > room - FIELD_INSET + 0.5;
  const partsText = `em ${parts} partes`;

  return (
    <View
      testID="parts-reps-field"
      style={styles.room}
      onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
    >
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          testID="parts-reps-measure"
          style={styles.natural}
          onLayout={(event) => setNeed(event.nativeEvent.layout.width)}
        >
          <AppText variant="body" style={styles.sumText}>
            {sum}
          </AppText>
        </View>
      </View>
      {tooWide && total !== null ? (
        <View
          accessible
          accessibilityLabel={`Repetições do ${label}: ${total} ${partsText}`}
          style={styles.box}
        >
          <AppText variant="body" color={colors.reps} style={styles.total} numberOfLines={1}>
            {String(total)}
          </AppText>
          <AppText
            variant="caption"
            color={colors.textMuted}
            style={styles.parts}
            numberOfLines={1}
          >
            {partsText}
          </AppText>
        </View>
      ) : (
        <SetNumberField
          label={`Repetições do ${label}`}
          value={sum}
          onChangeText={() => undefined}
          keyboardType="number-pad"
          maxLength={40}
          color={colors.reps}
          editable={false}
        />
      )}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    room: { flex: 1, minWidth: 0 },
    // Room enough for the sum to take its own width, whatever the field has.
    measure: { position: 'absolute', opacity: 0, left: 0, top: 0, width: 1000 },
    natural: { alignSelf: 'flex-start' },
    // The font of the field's number (`SetNumberField`).
    sumText: { fontFamily: fontFamilies.semiBold, fontSize: 16 },
    // The field's own box: the row keeps its height (48 dp).
    box: {
      height: 48,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    total: { fontFamily: fontFamilies.semiBold, fontSize: 16, lineHeight: 19 },
    parts: { fontSize: 9.5, lineHeight: 12 },
  });
