import type { StyleProp, ViewStyle } from 'react-native';

import type { AppTextProps } from '../AppText';
import { CutText } from '../CutText';
import { NameWithTag, type NameWithTagProps } from '../NameWithTag';
import { RoutineTitle, type RoutineTitleProps } from '../RoutineTitle';
import type { FullText } from './FullTextProvider';
import { ReadWhole } from './ReadWhole';
import { useCutFullText } from './useCutFullText';

/**
 * A routine title that is not inside anything tappable: cut, a tap on it shows the whole name
 * with its variation (mockup 223).
 */
export function TapRoutineTitle({
  boxStyle,
  ...props
}: Omit<RoutineTitleProps, 'onCutChange'> & { boxStyle?: StyleProp<ViewStyle> }) {
  const whole = useCutFullText({ kind: 'routine', parts: props.parts });
  return (
    <ReadWhole open={whole.open} style={boxStyle}>
      <RoutineTitle {...props} onCutChange={whole.onCutChange} />
    </ReadWhole>
  );
}

/**
 * A name (an exercise, a routine without its tag, a place) that is not inside anything tappable:
 * cut, a tap on it shows `fullText` (mockup 223).
 */
export function TapText({
  fullText,
  boxStyle,
  ...props
}: AppTextProps & { fullText: FullText; boxStyle?: StyleProp<ViewStyle> }) {
  const whole = useCutFullText(fullText);
  return (
    <ReadWhole open={whole.open} style={boxStyle}>
      <CutText {...props} onCutChange={whole.onCutChange} />
    </ReadWhole>
  );
}

/**
 * An exercise name with its group tag that is not inside anything tappable: cut, a tap on it shows
 * the whole name and the whole group (mockup 223).
 */
export function TapExerciseName({
  name,
  boxStyle,
  ...props
}: Omit<NameWithTagProps, 'onCutChange'> & { name: string; boxStyle?: StyleProp<ViewStyle> }) {
  const whole = useCutFullText({ kind: 'exercise', name, group: props.tag });
  return (
    <ReadWhole open={whole.open} style={boxStyle}>
      <NameWithTag {...props} onCutChange={whole.onCutChange} />
    </ReadWhole>
  );
}
