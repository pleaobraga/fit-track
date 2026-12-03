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
  /** Opens the choice of the load type. */
  onPress: () => void;
};

/**
 * What goes under the load of the set card (mockup 71): the selector of the load type and, for a
 * load per side above zero, the sum in the accent colour on a line of its own under it ("205 kg no
 * total"). A column, centred under the number: the half of the card has no room for them side by side.
 */
export function LoadTypeLine({ loadType, loadGrams, onPress }: Props): ReactElement {
  const word = LOAD_TYPE_WORDS[loadType];
  const sum =
    loadType === 'per_side' && loadGrams !== null && loadGrams > 0
      ? `${formatLoad(workLoadGrams(loadGrams, loadType))} kg`
      : null;

  return (
    <View testID="load-type-line" style={styles.column}>
      <LoadTypeSelector
        text={word}
        accessibilityLabel={`Tipo de carga: ${word}${sum === null ? '' : `, ${sum} no total`}`}
        onPress={onPress}
      />
      {sum === null ? null : (
        <AppText testID="load-type-sum" variant="label" color={colors.textMuted}>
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
  column: { flexDirection: 'column', alignItems: 'center', gap: 4 },
  sum: { fontFamily: fontFamilies.semiBold },
});
