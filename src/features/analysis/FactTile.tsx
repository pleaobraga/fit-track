import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Diff } from '@/domain/analysis/comparison';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

import { DiffValue } from './DiffValue';

type Props = {
  label: string;
  value: string;
  note: string;
  /** Optional leading icon tile (mockups 97 and 99). */
  icon?: IconName;
  iconColor?: string;
  iconBg?: string;
  /** Uses recessed surface0 when nested inside an outer surface1 summary card (mockup 97). */
  recessed?: boolean;
  /** Drawn before the note, on the same line, when it says up or down ("▲ 1.440 kg que na semana anterior"). */
  diff?: Diff;
};

/** A card of the pair at the top (mockups 97 and 99): icon tile, label, figure and note/diff. */
export function FactTile({
  label,
  value,
  note,
  icon,
  iconColor,
  iconBg,
  recessed = false,
  diff,
}: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const noteText = (
    <AppText variant="caption" color={colors.textMuted} style={styles.tileNote}>
      {note}
    </AppText>
  );
  return (
    <View style={[styles.tile, recessed && styles.recessed]}>
      <View style={styles.head}>
        {icon ? (
          <View style={[styles.iconTile, { backgroundColor: iconBg ?? colors.accentTile }]}>
            <Icon name={icon} size={12} color={iconColor ?? colors.accent} />
          </View>
        ) : null}
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1} style={styles.label}>
          {label}
        </AppText>
      </View>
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
      paddingHorizontal: 12,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    recessed: {
      backgroundColor: colors.surface0,
      paddingVertical: 10,
      paddingHorizontal: 10,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
    iconTile: {
      width: 22,
      height: 22,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: { flexShrink: 1 },
    tileValue: { fontSize: 24, lineHeight: 28 },
    tileNote: { fontSize: 11, lineHeight: 15, marginTop: 2 },
    noteRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: spacing.xs,
    },
  });
