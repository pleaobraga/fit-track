import type { ReactElement } from 'react';

import type { PlaceChoice } from '@/domain/analysis/placeFilter';
import { ChipStrip } from '@/ui/ChipStrip';

type Props = {
  /** The places of the period, "Todos" last (`placeChoices`). */
  choices: PlaceChoice[];
  /** The key of the place shown. */
  value: string;
  onChange: (key: string) => void;
};

/** The row of places under the period of the evolution of an exercise (mockup 39, frame 9). */
export function PlaceFilterStrip({ choices, value, onChange }: Props): ReactElement {
  return <ChipStrip testID="place-filter" choices={choices} value={value} onChange={onChange} />;
}
