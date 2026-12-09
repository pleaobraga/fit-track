import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type TextLayoutEvent,
} from 'react-native';

import type { AnalysisExerciseItem } from '@/db/repositories/analysisQueries';
import { formatIsoDayMonth } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useFullText } from '@/ui/fullText/FullTextProvider';
import { Tag } from '@/ui/Tag';

import { HighlightedName } from '../exercises/HighlightedName';
import { TAG_GAP, isCut, tagFitsBeside } from '@/ui/tagPlacement';

type Props = { item: AnalysisExerciseItem; query: string; onPress: () => void };

/** "14 treinos · última vez em 28/11" ("1 treino" for one). */
export function metaText(item: AnalysisExerciseItem): string {
  const count = `${item.workoutCount} ${item.workoutCount === 1 ? 'treino' : 'treinos'}`;
  return `${count} · última vez em ${formatIsoDayMonth(item.lastDate)}`;
}

/** The lines of a name, or the width of a box, as the same value until it really changes. */
function sameWidths(a: readonly number[] | undefined, b: readonly number[]): boolean {
  return a !== undefined && a.length === b.length && a.every((width, index) => width === b[index]);
}

/**
 * One exercise that has workouts (screen 32): its name, up to two lines, with the group tag beside
 * it when it fits and on the line of "N treinos · última vez em dd/mm" when it does not, and a
 * chevron. The choice is made by measure, from three that do not depend on where the tag is: the
 * width of the text column, the width of the tag and the lines the name takes with the whole
 * column (a hidden copy of the name measures them). Until all three are in, the tag is beside.
 * The row keeps the measures of one exercise only.
 */
export function AnalysisExerciseRow(props: Props) {
  return <MeasuredRow key={props.item.id} {...props} />;
}

function MeasuredRow({ item, query, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [rowWidth, setRowWidth] = useState<number>();
  const [tagWidth, setTagWidth] = useState<number>();
  const [nameLineWidths, setNameLineWidths] = useState<readonly number[]>();
  const showWhole = useFullText();
  // Held, a name cut at its two lines is shown whole (mockup 223).
  const openWhole = isCut(nameLineWidths?.length, 2)
    ? () => showWhole({ kind: 'exercise', name: item.name, group: item.groupName })
    : undefined;

  const beside =
    rowWidth === undefined || tagWidth === undefined || nameLineWidths === undefined
      ? true
      : tagFitsBeside({ rowWidth, nameLineWidths, tagWidth });

  const measureRow = (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width);
  const measureTag = (event: LayoutChangeEvent) => setTagWidth(event.nativeEvent.layout.width);
  const measureName = (event: TextLayoutEvent) => {
    const widths = event.nativeEvent.lines.map((line) => line.width);
    setNameLineWidths((current) => (sameWidths(current, widths) ? current : widths));
  };

  const tag = (
    <View
      testID={`analysis-exercise-tag-${item.id}`}
      style={[styles.tag, !beside && styles.tagOnMeta]}
    >
      <Tag label={item.groupName} />
    </View>
  );

  return (
    <Pressable
      testID={`analysis-exercise-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={openWhole}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View testID={`analysis-exercise-text-${item.id}`} onLayout={measureRow} style={styles.text}>
        <View testID={`analysis-exercise-title-${item.id}`} style={styles.line}>
          <HighlightedName name={item.name} query={query} numberOfLines={2} />
          {beside ? tag : null}
        </View>
        <View testID={`analysis-exercise-meta-${item.id}`} style={[styles.line, styles.meta]}>
          {beside ? null : tag}
          <AppText variant="caption" color={colors.textMuted} style={styles.metaText}>
            {metaText(item)}
          </AppText>
        </View>
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          style={styles.measure}
        >
          <HighlightedName
            name={item.name}
            query={query}
            onTextLayout={measureName}
            testID={`analysis-exercise-measure-${item.id}`}
          />
          {/* The whole tag, measured here: the one drawn on the meta line may be cut. */}
          <View
            testID={`analysis-exercise-measure-tag-${item.id}`}
            onLayout={measureTag}
            style={styles.measureTag}
          >
            <Tag label={item.groupName} whole />
          </View>
        </View>
      </View>
      {/* The heaviest load of all workouts (mockup 163, D29); the text column above gives way to
          it, so the tag drops to the meta line when name and tag no longer fit beside it. */}
      {item.maxLoadGrams > 0 ? (
        <View
          testID={`analysis-exercise-max-${item.id}`}
          accessible
          accessibilityLabel={`carga máxima ${formatLoad(item.maxLoadGrams)} kg`}
          style={styles.max}
        >
          <View style={styles.maxLine}>
            <AppText variant="body" color={colors.accent} style={styles.maxValue}>
              {formatLoad(item.maxLoadGrams)}
            </AppText>
            <AppText variant="caption" color={colors.accent} style={styles.maxUnit}>
              kg
            </AppText>
          </View>
          <AppText variant="caption" color={colors.textMuted} style={styles.maxNote}>
            máx.
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

// The row, its separator and its chevron are those of `ExerciseRow`; the line of the meta text
// has the drawing's 5 under the name ("margin-top: 5px", screen 32, ".v32-exrow2 .meta").
const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 56,
      marginBottom: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: 11,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    pressed: { backgroundColor: colors.surface2 },
    text: { flex: 1 },
    max: { flexShrink: 0, alignItems: 'flex-end', marginLeft: spacing.sm },
    maxLine: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
    maxValue: { fontFamily: fontFamilies.semiBold, fontSize: 16, lineHeight: 20 },
    maxUnit: { fontSize: 11, lineHeight: 15 },
    maxNote: { fontSize: 11, lineHeight: 15 },
    line: { flexDirection: 'row', alignItems: 'center', gap: TAG_GAP },
    meta: { marginTop: 5 },
    metaText: { flexShrink: 1 },
    tag: { flexShrink: 0 },
    // On the meta line the meta text wraps first: a tag of up to half the line stays whole (mockup
    // 163); a longer one stops at half and is cut at one line (mockup 217).
    tagOnMeta: { flexShrink: 0, maxWidth: '50%' },
    // The name with the whole column, off the layout and out of sight, only to be measured.
    measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
    measureTag: { alignSelf: 'flex-start', maxWidth: '100%' },
  });
