import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { loadLineLeft } from './loadLinePlacement';

type Measures = {
  /** Where the unit column starts in the value box: the number ends there. */
  unitX?: number;
  /** Where the text of the unit ends in the unit column. */
  unitTextEnd?: number;
  numberWidth?: number;
  lineWidth?: number;
};

const NO_MEASURES: Measures = {};

/**
 * Where the line under the load number goes (see `loadLineLeft`). The pieces are measured on the
 * screen, so the place is known after the first layout; until then the line is not drawn, so it
 * does not flash at the wrong place. Turned off (`enabled` false), it does nothing.
 */
export function useLoadLine(enabled: boolean) {
  const [measures, setMeasures] = useState(NO_MEASURES);

  const measure =
    (read: (event: LayoutChangeEvent) => Measures) =>
    (event: LayoutChangeEvent): void => {
      const patch = read(event);
      setMeasures((before) => {
        const same = (Object.keys(patch) as (keyof Measures)[]).every(
          (key) => before[key] === patch[key],
        );
        return same ? before : { ...before, ...patch };
      });
    };

  const { unitX, unitTextEnd, numberWidth, lineWidth } = measures;
  const ready =
    unitX !== undefined &&
    unitTextEnd !== undefined &&
    numberWidth !== undefined &&
    lineWidth !== undefined;
  const unitEnd = ready ? unitX + unitTextEnd : 0;

  return {
    onUnitLayout: enabled ? measure((event) => ({ unitX: event.nativeEvent.layout.x })) : undefined,
    onUnitTextLayout: enabled
      ? measure((event) => {
          const { x, width } = event.nativeEvent.layout;
          return { unitTextEnd: x + width };
        })
      : undefined,
    onNumberLayout: enabled
      ? measure((event) => ({ numberWidth: event.nativeEvent.layout.width }))
      : undefined,
    onLineLayout: enabled
      ? measure((event) => ({ lineWidth: event.nativeEvent.layout.width }))
      : undefined,
    /** False until every piece is measured: the line is then hidden, from the eye and the reader. */
    ready,
    /**
     * The line's own style: its place once measured, and hidden until then. The place is a
     * translation, not a margin: a margin would take room from the line and change the width that
     * is measured, so a line that grew could stay wrapped. `maxWidth` stops its right edge at the
     * end of "kg", and the offset never pushes it past that (see `loadLineLeft`).
     */
    lineStyle: ready
      ? {
          transform: [
            { translateX: loadLineLeft({ numberEnd: unitX, numberWidth, lineWidth, unitEnd }) },
          ],
          maxWidth: unitEnd,
        }
      : { opacity: 0 },
  };
}
