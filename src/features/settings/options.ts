import { formatClockTime } from '@/domain/duration';
import { formatLoad } from '@/domain/load';
import type { Option } from '@/ui/OptionSheet';

export type { Option };

const clock = (values: number[]): Option[] =>
  values.map((value) => ({ value, label: formatClockTime(value) }));

const grams = (values: number[]): Option[] =>
  values.map((value) => ({ value, label: `${formatLoad(value)} kg` }));

/** Average duration of one set, on the clock like the rest (mockup 175): 00:30 to 02:00. */
export const SECONDS_PER_SET_OPTIONS = clock([30, 45, 60, 90, 120]);

/** Rest used when the routine does not define one: 01:00 to 03:00. */
export const DEFAULT_REST_OPTIONS = clock([60, 90, 120, 150, 180]);

/** Increment of the plus and minus load buttons: 0,5 kg, 1 kg, 2 kg, 2,5 kg, 5 kg, 10 kg. */
export const LOAD_STEP_OPTIONS = grams([500, 1000, 2000, 2500, 5000, 10000]);

/** The label of `value`, also when it is not one of the options. */
export function labelFor(options: Option[], value: number, format: (value: number) => string) {
  return options.find((option) => option.value === value)?.label ?? format(value);
}

/** Whether `value` is one of the options; else it was typed as "Outro valor" (mockup 174). */
export function isListed(options: Option[], value: number) {
  return options.some((option) => option.value === value);
}
