import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextLayoutEvent,
  type ViewStyle,
} from 'react-native';

import { Tag } from './Tag';
import { TAG_GAP, isCut, nameColumnBeside, tagFitsBeside, wrapsBeside } from './tagPlacement';

export type NameSlot = {
  numberOfLines?: number;
  onTextLayout?: (event: TextLayoutEvent) => void;
  testID: string;
};

export type NameWithTagProps = {
  testID: string;
  /**
   * Draws the name. Called twice: for the name on screen (with the line limit) and for a copy out
   * of sight that measures it (no limit, with `onTextLayout`).
   */
  renderName: (slot: NameSlot) => ReactElement;
  tag: string;
  /**
   * Drawn in place of the group `Tag` (such as a status tag with its icon); `tag` stays its text.
   * Such a tag is never cut.
   */
  tagNode?: ReactElement;
  /** Where the tag goes when it does not fit beside the name. Default below. */
  apart?: 'below' | 'above';
  /** Lines of the name on screen. Default 2. */
  nameLines?: number;
  /** The space between the name and the tag beside it. Default `TAG_GAP` (8). */
  gap?: number;
  /** Told when the answer changes: the name or the tag does not fit and is cut with "…". */
  onCutChange?: (cut: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

/** The lines of a text, or the width of a box, as the same value until it really changes. */
function sameWidths(a: readonly number[] | undefined, b: readonly number[]): boolean {
  return a !== undefined && a.length === b.length && a.every((width, index) => width === b[index]);
}

const lineWidths = (event: TextLayoutEvent) => event.nativeEvent.lines.map((line) => line.width);

/**
 * A name with its tag (an exercise and its muscle group): the tag beside the name when it fits
 * there, and on its own line below (or above, `apart`) otherwise (mockup 217 · option 1). It fits when the name takes
 * one line with the tag after it, or, for a longer name, when the name takes no more than its
 * `nameLines` lines in the column the tag leaves it, and that column is at least half the row
 * (user, 08/12/2026: "ao lado se couber"). The name has `nameLines` lines and the tag one, each
 * cut with "…". The choice is made by measure, from what does not depend on where the tag is: the
 * width of the row, the lines the name takes with the whole row and in the column beside the tag,
 * and the width of the whole tag (copies out of sight measure the last three). Until the first
 * measures are in, the tag is beside; a longer name waits below for the column beside.
 */
export function NameWithTag({
  testID,
  renderName,
  tag,
  tagNode,
  apart = 'below',
  nameLines = 2,
  gap = TAG_GAP,
  onCutChange,
  style,
}: NameWithTagProps) {
  const [rowWidth, setRowWidth] = useState<number>();
  const [tagWidth, setTagWidth] = useState<number>();
  const [tagLineCount, setTagLineCount] = useState<number>();
  const [nameLineWidths, setNameLineWidths] = useState<readonly number[]>();
  const [besideLines, setBesideLines] = useState<{ column: number; count: number }>();

  const measured = rowWidth !== undefined && tagWidth !== undefined && nameLineWidths !== undefined;
  const oneLine = measured && tagFitsBeside({ rowWidth, nameLineWidths, tagWidth, gap });
  // The column beside the tag, measured only for a name that does not fit on one line with it and
  // is not cut with the whole row (then it is cut beside the tag too).
  const column =
    measured && !oneLine && !isCut(nameLineWidths.length, nameLines)
      ? nameColumnBeside({ rowWidth, tagWidth, gap })
      : undefined;
  const lineCountBeside =
    column !== undefined && besideLines?.column === column ? besideLines.count : undefined;
  const beside = !measured || oneLine || wrapsBeside({ lineCountBeside, nameLines });
  const cut = isCut(nameLineWidths?.length, nameLines) || isCut(tagLineCount, 1);

  // Told only when the answer changes; nothing is cut before the measures.
  const reported = useRef(false);
  useEffect(() => {
    if (cut === reported.current) return;
    reported.current = cut;
    onCutChange?.(cut);
  }, [cut, onCutChange]);

  const measureRow = (event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    setRowWidth((current) => (current === width ? current : width));
  };
  const measureTag = (event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    setTagWidth((current) => (current === width ? current : width));
  };
  const measureTagLines = (event: TextLayoutEvent) =>
    setTagLineCount(event.nativeEvent.lines.length);
  const measureName = (event: TextLayoutEvent) => {
    const widths = lineWidths(event);
    setNameLineWidths((current) => (sameWidths(current, widths) ? current : widths));
  };

  const measureBeside = (event: TextLayoutEvent) => {
    if (column === undefined) return;
    const count = event.nativeEvent.lines.length;
    setBesideLines((current) =>
      current?.column === column && current.count === count ? current : { column, count },
    );
  };

  const name = renderName({ numberOfLines: nameLines, testID: `${testID}-name` });

  return (
    <View testID={testID} onLayout={measureRow} style={style}>
      {beside ? (
        <View testID={`${testID}-row`} style={[styles.row, { gap }]}>
          <View style={styles.nameBeside}>{name}</View>
          <View
            testID={`${testID}-tag-beside`}
            style={[styles.tagBeside, !measured && styles.tagUnmeasured]}
          >
            {tagNode ?? <Tag label={tag} />}
          </View>
        </View>
      ) : apart === 'above' ? (
        <>
          <View testID={`${testID}-tag-above`} style={styles.tagAbove}>
            {tagNode ?? <Tag label={tag} />}
          </View>
          {name}
        </>
      ) : (
        <>
          {name}
          <View testID={`${testID}-tag-below`} style={styles.tagBelow}>
            {tagNode ?? <Tag label={tag} />}
          </View>
        </>
      )}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={styles.measure}
      >
        {renderName({ onTextLayout: measureName, testID: `${testID}-measure` })}
        <View testID={`${testID}-measure-tag`} onLayout={measureTag} style={styles.measureTag}>
          {tagNode ?? <Tag label={tag} whole onTextLayout={measureTagLines} />}
        </View>
        {column === undefined ? null : (
          <View testID={`${testID}-measure-beside-column`} style={{ width: column }}>
            {renderName({ onTextLayout: measureBeside, testID: `${testID}-measure-beside` })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  nameBeside: { flex: 1, minWidth: 0 },
  tagBeside: { flexShrink: 0 },
  // Before the measures a long tag must not take the name's room for a frame.
  tagUnmeasured: { flexShrink: 1, maxWidth: '60%' },
  tagBelow: { marginTop: 6, alignSelf: 'flex-start', maxWidth: '100%' },
  tagAbove: { marginBottom: 6, alignSelf: 'flex-start', maxWidth: '100%' },
  // The name and the tag with the whole row, off the layout and out of sight, only to be measured.
  measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
  measureTag: { alignSelf: 'flex-start', maxWidth: '100%' },
});
