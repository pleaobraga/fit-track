import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  /** Opens the whole text; `undefined` while the text is not cut, and then nothing is tappable. */
  open: (() => void) | undefined;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Room to touch around the text; by default 8 dp above and below (a title of one or two lines). */
  hitSlop?: { top: number; bottom: number };
};

/** Reaches 48 dp around a title of one or two lines. */
const HIT_SLOP = { top: 8, bottom: 8 };

/**
 * A title that is not inside anything tappable: while it is cut, a tap on it opens the sheet of
 * the whole text (mockup 223). The box is always there, so the title is never drawn anew (and
 * measured again) when it becomes cut.
 */
export function ReadWhole({ open, children, style, testID, hitSlop = HIT_SLOP }: Props) {
  return (
    <Pressable
      testID={testID}
      disabled={open === undefined}
      accessible={open !== undefined}
      accessibilityRole={open ? 'button' : undefined}
      accessibilityHint={open ? 'Mostra o texto inteiro' : undefined}
      hitSlop={hitSlop}
      onPress={open}
      style={style}
    >
      {children}
    </Pressable>
  );
}
