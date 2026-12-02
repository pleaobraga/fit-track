import { useState } from 'react';
import { Keyboard } from 'react-native';

import { formatClockTime } from '@/domain/duration';
import { OptionSheet, type Option } from '@/ui/OptionSheet';

import { SelectField } from './SelectField';

const LABEL = 'Descanso entre séries';
const EMPTY_VALUE = '__:__';
/** Matches no option: the list opens with none checked, still a list of radios. */
const NO_OPTION = 0;

const OPTIONS: Option[] = [60, 90, 120, 150, 180].map((seconds) => ({
  value: seconds,
  label: formatClockTime(seconds),
}));

type Props = { value: number | null; onChange: (seconds: number) => void };

/**
 * The rest between sets of the routine, written as a clock time and chosen from a short list.
 * A rest the list does not have (30 or 45 s from before) is still shown, with nothing checked.
 */
export function RestField({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SelectField
        label={LABEL}
        value={value === null ? EMPTY_VALUE : formatClockTime(value)}
        leadingIcon="clock"
        empty={value === null}
        active={open}
        onPress={() => {
          // The name keeps the cursor (and its outline) when this field is touched: take it away.
          Keyboard.dismiss();
          setOpen(true);
        }}
      />
      <OptionSheet
        visible={open}
        title={LABEL}
        options={OPTIONS}
        value={value ?? NO_OPTION}
        onSelect={(seconds) => {
          onChange(seconds);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
