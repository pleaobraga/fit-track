import { formatClockTime, formatSeconds } from '@/domain/duration';
import { formatLoad } from '@/domain/load';
import type { Option } from '@/ui/OptionSheet';

export type { Option };

const seconds = (values: number[]): Option[] =>
  values.map((value) => ({ value, label: formatSeconds(value) }));

const clock = (values: number[]): Option[] =>
  values.map((value) => ({ value, label: formatClockTime(value) }));

const grams = (values: number[]): Option[] =>
  values.map((value) => ({ value, label: `${formatLoad(value)} kg` }));

/** Average duration of one set: 30 s, 45 s, 1 min, 1 min 30 s, 2 min. */
export const SECONDS_PER_SET_OPTIONS = seconds([30, 45, 60, 90, 120]);

/** Rest used when the routine does not define one: 01:00 to 03:00. */
export const DEFAULT_REST_OPTIONS = clock([60, 90, 120, 150, 180]);

/** Step of the plus and minus load buttons: 0,5 kg, 1 kg, 2 kg, 2,5 kg, 5 kg, 10 kg. */
export const LOAD_STEP_OPTIONS = grams([500, 1000, 2000, 2500, 5000, 10000]);

/** The label of `value`, also when it is not one of the options. */
export function labelFor(options: Option[], value: number, format: (value: number) => string) {
  return options.find((option) => option.value === value)?.label ?? format(value);
}
