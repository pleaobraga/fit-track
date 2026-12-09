import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type TextLayoutEvent,
  type ViewStyle,
} from 'react-native';

import { AppText, type AppTextProps } from './AppText';
import { isCut } from './tagPlacement';

type CutTextProps = AppTextProps & {
  /** Told when the answer changes: the text takes more lines than `numberOfLines`. */
  onCutChange?: (cut: boolean) => void;
  /** Style of the box that holds the text and its hidden copy (where `flex: 1` goes). */
  boxStyle?: StyleProp<ViewStyle>;
};

/**
 * Tells whether `numberOfLines` cuts a text (mockup 223): a copy with no line limit, out of sight,
 * says how many lines the whole text takes. Nothing is cut before that measure.
 */
export function useCutLines(
  numberOfLines: number | undefined,
  onCutChange: ((cut: boolean) => void) | undefined,
): (event: TextLayoutEvent) => void {
  const [lineCount, setLineCount] = useState<number>();
  const cut = isCut(lineCount, numberOfLines);
  const reported = useRef(false);
  useEffect(() => {
    if (cut === reported.current) return;
    reported.current = cut;
    onCutChange?.(cut);
  }, [cut, onCutChange]);
  return (event) => setLineCount(event.nativeEvent.lines.length);
}

/** An `AppText` that says when its line limit cuts it. Without `onCutChange` it is an `AppText`. */
export function CutText({ onCutChange, boxStyle, ...props }: CutTextProps): ReactElement {
  if (!onCutChange) return <AppText {...props} />;
  return <MeasuredText {...props} onCutChange={onCutChange} boxStyle={boxStyle} />;
}

function MeasuredText({
  onCutChange,
  boxStyle,
  ...props
}: CutTextProps & { onCutChange: (cut: boolean) => void }) {
  const measure = useCutLines(props.numberOfLines, onCutChange);
  return (
    <View style={boxStyle}>
      <AppText {...props} />
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={styles.measure}
      >
        <AppText
          {...props}
          numberOfLines={undefined}
          testID={props.testID === undefined ? undefined : `${props.testID}-measure`}
          onTextLayout={measure}
        />
      </View>
    </View>
  );
}

export const cutMeasureStyle = StyleSheet.create({
  // The whole text with the whole width, off the layout and out of sight, only to be measured.
  measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
});
const styles = cutMeasureStyle;
