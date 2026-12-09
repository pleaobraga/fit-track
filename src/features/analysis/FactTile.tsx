import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Diff } from '@/domain/analysis/comparison';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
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
  /** The start of the note, in its own colour and semibold ("2.438 kg a menos", mockup 180). */
  noteLead?: { text: string; color: string };
  /** The note beside the figure, aligned right, for a tile on a whole line (mockup 179, option 2). */
  noteBeside?: boolean;
  /** A line of its own above the note, in the same style ("06:34 – 07:22", mockup 196). */
  noteFirstLine?: string;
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
  noteLead,
  noteBeside = false,
  noteFirstLine,
}: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const noteLine = (
    <AppText
      variant="caption"
      color={colors.textMuted}
      style={[styles.tileNote, noteBeside && styles.noteBeside]}
    >
      {noteLead ? (
        <AppText variant="caption" color={noteLead.color} style={styles.noteLead}>
          {noteLead.text}
        </AppText>
      ) : null}
      {noteLead ? ` ${note}` : note}
    </AppText>
  );
  const noteText =
    noteFirstLine === undefined ? (
      noteLine
    ) : (
      <View style={noteBeside && styles.noteBeside}>
        <AppText
          variant="caption"
          color={colors.textMuted}
          style={[styles.tileNote, noteBeside && styles.noteBesideText]}
        >
          {noteFirstLine}
        </AppText>
        {noteLine}
      </View>
    );
  const figure = (
    <>
      <AppText variant="caption" color={colors.textMuted} numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
      <View style={styles.valueRow}>
        {icon ? (
          <View style={[styles.iconTile, { backgroundColor: iconBg ?? colors.accentTile }]}>
            <Icon name={icon} size={14} color={iconColor ?? colors.accent} />
          </View>
        ) : null}
        {/* The number and its unit on one line, shrinking to fit (mockup 221). */}
        <AppText variant="number" numberOfLines={1} fit style={styles.tileValue}>
          {value}
        </AppText>
      </View>
    </>
  );
  return (
    <View
      testID="fact-tile"
      style={[styles.tile, recessed && styles.recessed, noteBeside && styles.tileBeside]}
    >
      {noteBeside ? <View style={styles.figureBeside}>{figure}</View> : figure}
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
    label: { marginBottom: 5 },
    valueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    iconTile: {
      width: 24,
      height: 24,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    tileValue: { fontSize: 24, lineHeight: 28, flexShrink: 1 },
    tileNote: { fontSize: 11, lineHeight: 15, marginTop: 2 },
    noteLead: { fontFamily: fontFamilies.semiBold, fontSize: 11, lineHeight: 15 },
    // A whole line: the figure on the left keeps its size, the note takes the rest, aligned right.
    tileBeside: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    figureBeside: { flexShrink: 0 },
    noteBeside: { flex: 1, marginTop: 0, textAlign: 'right' },
    noteBesideText: { marginTop: 0, textAlign: 'right' },
    noteRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: spacing.xs,
    },
  });
