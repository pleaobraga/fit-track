import type { LoadType } from '@/domain/loadType';

import type { Option } from './OptionSheet';

/**
 * How the sheet of "Tipo de carga" names the two types, with what each one means for the work. The
 * sheet of the workout and the one of the planned sets of a routine offer the same choices.
 */
export const LOAD_TYPE_OPTIONS: Option<LoadType>[] = [
  { value: 'total', label: 'Peso total', description: 'o número é a soma: conta uma vez' },
  {
    value: 'per_side',
    label: 'Cada lado',
    description: 'o número é o peso de um lado: conta em dobro',
  },
];

/** The title of the load column of the planned sets: the label the sheet gives the type. */
export const LOAD_TYPE_TITLES = Object.fromEntries(
  LOAD_TYPE_OPTIONS.map((option) => [option.value, option.label]),
) as Record<LoadType, string>;
