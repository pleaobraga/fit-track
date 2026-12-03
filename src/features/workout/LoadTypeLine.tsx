import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatLoad } from '@/domain/load';
import { LOAD_TYPE_WORDS, workLoadGrams, type LoadType } from '@/domain/loadType';
import { colors, fontFamilies } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { LoadTypeSelector } from '@/ui/LoadTypeSelector';

type Props = {
  loadType: LoadType;
  /** The number written, in the type given; null while there is none. */
  loadGrams: number | null;
  /** Makes the type a selector that opens its choice. Left out, the line is plain text. */
  onPress?: () => void;
};

/**
 * The line under the load of the set card (mockup 38): the selector of the load type and, for a
 * load per side above zero, the sum in the accent colour ("40 kg no total"). Without `onPress` it is plain text.
 */
export function LoadTypeLine({ loadType, loadGrams, onPress }: Props): ReactElement {
  const word = LOAD_TYPE_WORDS[loadType];
  const sum =
    loadType === 'per_side' && loadGrams !== null && loadGrams > 0
      ? `${formatLoad(workLoadGrams(loadGrams, loadType))} kg`
      : null;

  return (
    <View style={styles.row}>
      {onPress ? (
        <LoadTypeSelector
          text={word}
          accessibilityLabel={`Tipo de carga: ${word}${sum === null ? '' : `, ${sum} no total`}`}
          onPress={onPress}
        />
      ) : (
        <AppText variant="label" color={colors.textSecondary}>
          {word}
        </AppText>
      )}
      {sum === null ? null : (
        <AppText variant="label" color={colors.textMuted}>
          <AppText variant="label" color={colors.accent} style={styles.sum}>
            {sum}
          </AppText>
          {' no total'}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sum: { fontFamily: fontFamilies.semiBold },
});
