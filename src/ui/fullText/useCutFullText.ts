import { useState } from 'react';

import { useFullText, type FullText } from './FullTextProvider';

/**
 * Whether a text is cut, and what opens its whole text (mockup 223). Give `onCutChange` to the
 * text that measures itself (`CutText`, `NameWithTag`, `RoutineTitle`); `open` is `undefined`
 * while the text is not cut, so the sheet never opens for a text that is whole.
 */
export function useCutFullText(text: FullText): {
  cut: boolean;
  onCutChange: (cut: boolean) => void;
  open: (() => void) | undefined;
} {
  const [cut, setCut] = useState(false);
  const show = useFullText();
  return { cut, onCutChange: setCut, open: cut ? () => show(text) : undefined };
}
