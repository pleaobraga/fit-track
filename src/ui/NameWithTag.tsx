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
import { TAG_GAP, isCut, tagFitsBeside } from './tagPlacement';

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
 * A name with its tag (an exercise and its muscle group): the tag beside the name when the name
 * fits on one line with it, and on its own line below otherwise (mockup 217 · option 1). The name
 * has `nameLines` lines and the tag one, each cut with "…". The choice is made by measure, from
 * three that do not depend on where the tag is: the width of the row, the lines the name takes
 * with the whole row and the width of the whole tag (a copy out of sight measures the last two).
 * Until all three are in, the tag is beside.
 */
export function NameWithTag({
  testID,
  renderName,
  tag,
  nameLines = 2,
  gap = TAG_GAP,
  onCutChange,
  style,
}: NameWithTagProps) {
  const [rowWidth, setRowWidth] = useState<number>();
  const [tagWidth, setTagWidth] = useState<number>();
  const [tagLineCount, setTagLineCount] = useState<number>();
  const [nameLineWidths, setNameLineWidths] = useState<readonly number[]>();

  const measured = rowWidth !== undefined && tagWidth !== undefined && nameLineWidths !== undefined;
  const beside = measured ? tagFitsBeside({ rowWidth, nameLineWidths, tagWidth, gap }) : true;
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
            <Tag label={tag} />
          </View>
        </View>
      ) : (
        <>
          {name}
          <View testID={`${testID}-tag-below`} style={styles.tagBelow}>
            <Tag label={tag} />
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
          <Tag label={tag} whole onTextLayout={measureTagLines} />
        </View>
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
  // The name and the tag with the whole row, off the layout and out of sight, only to be measured.
  measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
  measureTag: { alignSelf: 'flex-start', maxWidth: '100%' },
});
