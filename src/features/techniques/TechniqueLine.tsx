import { Pressable, StyleSheet, View } from 'react-native';

import { PARTS } from '@/domain/techniques/catalog';
import { waysCandidates, waysText } from '@/domain/techniques/text';
import type { Technique } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { FitFirst } from '@/ui/FitFirst';
import { Icon } from '@/ui/Icon';

type Props = {
  technique: Technique;
  /** The seconds of the short pause of the set; 0 for a technique with no pause. */
  pauseSeconds: number;
  /** The chip of the parts name: opens the technique sheet. */
  onPressTechnique?: () => void;
  /** The pause chip: opens the pause of this set. */
  onPressPause?: () => void;
  /** The ways: open the technique sheet on "Execução" (mockup 254 · opção 1). */
  onPressWays?: () => void;
};

/**
 * The line of the technique in the set card (mockups 224 and 226): the parts name with a ⌄, the
 * ways, and the short pause at the right ("15 s"), or "sem pausa" for a kind with none. With no
 * parts it is the ways alone. Nothing for a set with neither. The ways show those that fit whole
 * and "+N" for the others, and a tap on them opens the sheet on "Execução" (mockup 254 · opção 1).
 */
export function TechniqueLine({
  technique,
  pauseSeconds,
  onPressTechnique,
  onPressPause,
  onPressWays,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const ways = waysText(technique.ways);
  const parts = technique.parts;
  if (!parts && ways === '') return null;

  return (
    <View testID="technique-line" style={styles.line}>
      {parts ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Técnica: ${PARTS[parts.kind].word}`}
          hitSlop={{ top: 10, bottom: 10 }}
          onPress={onPressTechnique}
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
        >
          <AppText variant="label" color={colors.workSet} style={styles.chipText}>
            {PARTS[parts.kind].name}
          </AppText>
          <Icon name="chevron-down" size={12} color={colors.workSet} />
        </Pressable>
      ) : null}
      {ways !== '' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Execução: ${ways}`}
          hitSlop={{ top: 10, bottom: 10 }}
          onPress={onPressWays ?? onPressTechnique}
          style={({ pressed }) => [styles.waysBox, pressed && styles.pressed]}
        >
          <FitFirst
            testID="technique-ways"
            candidates={waysCandidates(technique.ways)}
            render={(candidate) => (
              <AppText
                variant="caption"
                color={colors.textSecondary}
                numberOfLines={1}
                style={styles.ways}
              >
                {candidate.text}
                {candidate.more > 0 ? (
                  <AppText variant="caption" color={colors.textMuted}>
                    {` +${candidate.more}`}
                  </AppText>
                ) : null}
              </AppText>
            )}
          />
        </Pressable>
      ) : (
        <View style={styles.spacer} />
      )}
      {parts ? (
        PARTS[parts.kind].hasPause ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Pausa curta de ${pauseSeconds} segundos`}
            hitSlop={{ top: 10, bottom: 10 }}
            onPress={onPressPause}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          >
            <Icon name="clock" size={13} color={colors.textMuted} />
            <AppText variant="label" color={colors.textSecondary} style={styles.chipText}>
              {`${pauseSeconds} s`}
            </AppText>
          </Pressable>
        ) : (
          <AppText variant="caption" color={colors.textMuted}>
            sem pausa
          </AppText>
        )
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
    chip: {
      height: 28,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    chipText: { fontFamily: fontFamilies.medium, fontSize: 12.5, lineHeight: 16 },
    pressed: { opacity: 0.78 },
    waysBox: { flex: 1, minWidth: 0, minHeight: 28, flexDirection: 'row', alignItems: 'center' },
    ways: { flexShrink: 1 },
    spacer: { flex: 1 },
  });
