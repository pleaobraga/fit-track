import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import { formatIsoDate, parseIsoDate, todayIsoDate } from '@/domain/dates';

import { SelectField } from './SelectField';

type Props = { value: string; onChange: (date: string) => void };

/** The day the routine starts counting from; tapping it opens the native date dialog. */
export function StartDateField({ value, onChange }: Props) {
  const open = () =>
    DateTimePickerAndroid.open({
      value: parseIsoDate(value),
      mode: 'date',
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(todayIsoDate(date));
      },
    });
  return (
    <SelectField label="Começa em" value={formatIsoDate(value)} icon="calendar" onPress={open} />
  );
}
