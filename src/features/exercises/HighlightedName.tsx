import { StyleSheet, Text, type TextLayoutEvent } from 'react-native';

import { matchRanges } from '@/domain/text';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import type { ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Range = [start: number, end: number];

/** Where any word of the query appears in the name, merged so that no span overlaps another. */
function highlightRanges(name: string, query: string): Range[] {
  const ranges = query
    .split(/\s+/u)
    .flatMap((word) => matchRanges(name, word))
    .sort((a, b) => a[0] - b[0]);
  const merged: Range[] = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

type Props = {
  name: string;
  query: string;
  /** For a row that cannot be chosen: the name and its matches are toned down. */
  dimmed?: boolean;
  /** Cuts the name to this many lines, with an ellipsis; absent, it takes as many as it needs. */
  numberOfLines?: number;
  /** For a caller that measures the name: how it broke into lines. */
  onTextLayout?: (event: TextLayoutEvent) => void;
  testID?: string;
};

/** An exercise name with the parts that match the search in the accent color. */
export function HighlightedName({
  name,
  query,
  dimmed = false,
  numberOfLines,
  onTextLayout,
  testID,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const ranges = highlightRanges(name, query);
  const parts: { start: number; text: string; match: boolean }[] = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor)
      parts.push({ start: cursor, text: name.slice(cursor, start), match: false });
    parts.push({ start, text: name.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < name.length) parts.push({ start: cursor, text: name.slice(cursor), match: false });

  return (
    <AppText
      variant="heading"
      color={dimmed ? colors.textFaint : colors.text}
      style={styles.name}
      numberOfLines={numberOfLines}
      onTextLayout={onTextLayout}
      testID={testID}
    >
      {parts.map((part) =>
        part.match ? (
          <Text key={part.start} style={dimmed ? styles.matchDimmed : styles.match}>
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </AppText>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    name: { flexShrink: 1 },
    match: { color: colors.accent },
    matchDimmed: { color: colors.accentDim },
  });
