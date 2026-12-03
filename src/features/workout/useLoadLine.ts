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
    /** The line's own style: its place once measured, and hidden until then. */
    lineStyle: ready
      ? {
          marginLeft: loadLineLeft({ numberEnd: unitX, numberWidth, lineWidth, unitEnd }),
          maxWidth: unitEnd,
        }
      : { opacity: 0 },
  };
}
