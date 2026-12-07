import { StyleSheet, View } from 'react-native';

import { pickColumns, type ColumnIndex, type PositionCard } from '@/domain/analysis/comparison';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { DiffCell, spokenColumns, ValueCell } from './NumberBlock';

type Props = {
  cards: PositionCard[];
  /** The sentence under the cards that says what the differences are against. */
  caption: string;
  /** What each of the three averages is called (`SUMMARY_HEADERS`). */
  headers: [string, string, string];
  /** The columns shown; the others are neither drawn nor read aloud. */
  columns: readonly ColumnIndex[];
};

/**
 * The summary per position at the top of the numbers view (mockup 30, frame 4, ".v30-card"): a
 * card for each position the exercise was done in, with how many workouts it had and the average
 * of each number; the positions that are not the usual one also say how each average differs
 * from the usual one's. The caption closes the list.
 */
export function PositionSummary({ cards, caption, headers, columns }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const shownHeaders = pickColumns(headers, columns);
  return (
    <View>
      {cards.map((card) => {
        const values = pickColumns(card.values, columns);
        const diffs = card.diffs === null ? null : pickColumns(card.diffs, columns);
        return (
          <View
            key={card.position}
            testID={`position-card-${card.position}`}
            accessible
            accessibilityLabel={[
              `${card.title}, ${card.countText}`,
              ...spokenColumns(shownHeaders, values, diffs),
            ].join('. ')}
            style={styles.card}
          >
            <View style={styles.title}>
              <AppText variant="number" style={styles.name}>
                {card.title}
              </AppText>
              <AppText variant="caption" color={colors.textMuted} style={styles.count}>
                {card.countText}
              </AppText>
            </View>
            <View style={styles.headers}>
              {shownHeaders.map((header) => (
                <AppText
                  key={header}
                  variant="caption"
                  color={colors.textFaint}
                  numberOfLines={1}
                  style={styles.header}
                >
                  {header}
                </AppText>
              ))}
            </View>
            <View style={styles.line}>
              {values.map((value, index) => (
                <ValueCell key={index} value={value} />
              ))}
            </View>
            {diffs !== null ? (
              <View style={[styles.line, styles.diffs]}>
                {diffs.map((diff, index) => (
                  <DiffCell key={index} diff={diff} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
      <AppText variant="caption" color={colors.textMuted} style={styles.caption}>
        {caption}
      </AppText>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.lg,
      // The thin border of the other cards of the analyses (mockup 163, D27).
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    title: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    name: { fontFamily: fontFamilies.condensedSemiBold, fontSize: 18, lineHeight: 20 },
    count: { fontSize: 12, lineHeight: 17 },
    headers: {
      flexDirection: 'row',
      marginTop: 6,
      paddingBottom: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    header: { flex: 1, fontSize: 10, lineHeight: 14, textAlign: 'right' },
    line: { flexDirection: 'row', marginTop: 4 },
    diffs: { marginTop: 3 },
    caption: { fontSize: 11, lineHeight: 16, marginTop: 6 },
  });
