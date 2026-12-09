import { Pressable, StyleSheet, View } from 'react-native';

import type { ExerciseSetsOffer } from '@/db/repositories/routineSets';
import {
  loadsLine,
  offerLine,
  SAVE_SETS_TEXT,
  savedLine,
  type SetsOffer,
} from '@/domain/routines/saveSets';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { SetCounts } from './SetCounts';

type Props = {
  /** The offer of the exercise now; null when today matches the routine. */
  item: ExerciseSetsOffer | null;
  /** The offer saved from this screen, for the notice; shown only while `item` is null. */
  saved: SetsOffer | null;
  onPress: () => void;
};

/** The second line of the button: "na ficha 60 kg · hoje 67,6 kg" or "1 aquec. + 2 trab. → 2 aquec. + 4 trab.". */
function OfferLineText({ offer }: { offer: SetsOffer }) {
  const colors = useColors();
  const line = offerLine(offer);
  // A technique that changed says itself: "Trab. 2 com rest-pause" (mockup 238).
  if (offer.detail) {
    return (
      <AppText variant="caption" color={colors.workSet} numberOfLines={1}>
        {offer.detail}
      </AppText>
    );
  }
  if (line.kind === 'loads') {
    return (
      <AppText variant="caption" color={colors.textMuted}>
        {loadsLine(line)}
      </AppText>
    );
  }
  return (
    <AppText variant="caption" accessibilityLabel={`${line.planned} → ${line.next}`}>
      <SetCounts text={line.planned} variant="caption" />
      <AppText variant="caption" color={colors.textMuted}>
        {' → '}
      </AppText>
      <SetCounts text={line.next} variant="caption" />
    </AppText>
  );
}

/**
 * Under the card of a done exercise, outside it (mockups 215 and 216): "Atualizar as cargas da ficha" or
 * "Atualizar as séries da ficha" with what changes below, opening the sheet; once saved, the calm notice
 * "Cargas/Séries atualizadas na ficha" with the green check and what the routine has now. Nothing when
 * today matches the routine and nothing was saved.
 */
export function SaveSetsButton({ item, saved, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (item !== null) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={SAVE_SETS_TEXT.button[item.offer.kind]}
        onPress={onPress}
        style={({ pressed }) => [styles.frame, styles.button, pressed && styles.pressed]}
      >
        <Icon name="clipboard-check" size={19} color={colors.accent} />
        <View style={styles.texts}>
          <AppText variant="heading" numberOfLines={1} style={styles.title}>
            {SAVE_SETS_TEXT.button[item.offer.kind]}
          </AppText>
          <OfferLineText offer={item.offer} />
        </View>
      </Pressable>
    );
  }
  if (saved === null) return null;
  return (
    <View testID="sets-saved-notice" style={[styles.frame, styles.notice]}>
      <Icon name="check" size={18} color={colors.up} />
      <View style={styles.texts}>
        <AppText
          variant="heading"
          color={colors.textSecondary}
          numberOfLines={1}
          style={styles.title}
        >
          {SAVE_SETS_TEXT.saved[saved.kind]}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {savedLine(saved)}
        </AppText>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    frame: {
      minHeight: 58,
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 9,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
    },
    button: { backgroundColor: colors.surface1 },
    pressed: { backgroundColor: colors.surface2 },
    notice: { backgroundColor: colors.surface0 },
    texts: { flexShrink: 1 },
    title: { fontFamily: fontFamilies.semiBold },
  });
