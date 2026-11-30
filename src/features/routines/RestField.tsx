import { useState } from 'react';

import { formatSeconds } from '@/domain/duration';
import { OptionSheet, type Option } from '@/ui/OptionSheet';

import { SelectField } from './SelectField';

const LABEL = 'Descanso entre séries';
const UNDEFINED_LABEL = 'não definido';
/** The sheet picks numbers; zero stands for "not defined" (a rest of 0 s is never useful). */
const UNDEFINED = 0;

const OPTIONS: Option[] = [
  { value: UNDEFINED, label: UNDEFINED_LABEL },
  ...[30, 45, 60, 90, 120, 150, 180].map((seconds) => ({
    value: seconds,
    label: formatSeconds(seconds),
  })),
];

type Props = { value: number | null; onChange: (seconds: number | null) => void };

/** The rest between sets of the routine, chosen from a short list. */
export function RestField({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SelectField
        label={LABEL}
        value={value === null ? UNDEFINED_LABEL : formatSeconds(value)}
        onPress={() => setOpen(true)}
      />
      <OptionSheet
        visible={open}
        title={LABEL}
        options={OPTIONS}
        value={value ?? UNDEFINED}
        onSelect={(seconds) => {
          onChange(seconds === UNDEFINED ? null : seconds);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
