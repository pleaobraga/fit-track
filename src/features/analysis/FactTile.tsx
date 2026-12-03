import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Diff } from '@/domain/analysis/comparison';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { DiffValue } from './DiffValue';

type Props = {
  label: string;
  value: string;
  note: string;
  /** Drawn before the note, on the same line, when it says up or down ("▲ 1.440 kg que na semana anterior"). */
  diff?: Diff;
};

/** A card of the pair at the top (mockup 09, ".tile2"; mockup 37, ".v37-fact"): a label, the figure and a line under it. */
export function FactTile({ label, value, note, diff }: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const noteText = (
    <AppText variant="caption" color={colors.textMuted} style={styles.tileNote}>
      {note}
    </AppText>
  );
  return (
    <View style={styles.tile}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <AppText variant="number" style={styles.tileValue}>
        {value}
      </AppText>
      {diff !== undefined && diff.direction !== 'same' ? (
        <View style={styles.noteRow}>
          <DiffValue diff={diff} />
          {noteText}
        </View>
      ) : (
        noteText
      )}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    tile: {
      flex: 1,
      paddingVertical: spacing.md,
      paddingHorizontal: 14,
      borderRadius: radius.lg,
      backgroundColor: colors.surface1,
    },
    tileValue: { fontSize: 26, lineHeight: 31 },
    tileNote: { fontSize: 11, lineHeight: 15 },
    noteRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: spacing.xs,
    },
  });
