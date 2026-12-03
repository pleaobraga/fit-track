import { StyleSheet, View } from 'react-native';

import type { Recurrence } from '@/domain/routines/types';
import { useColors } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Segmented } from '@/ui/Segmented';
import { Stepper } from '@/ui/Stepper';

import { WeekdayButtons } from './WeekdayButtons';

type Props = {
  value: Recurrence;
  /** The days toggled, the stepper. */
  onChange: (recurrence: Recurrence) => void;
  /** The segmented control. */
  onChangeType: (type: Recurrence['type']) => void;
};

const TYPES = [
  { value: 'rest_days', label: 'Descanso em dias' },
  { value: 'weekdays', label: 'Dias da semana' },
] as const;

const MAX_REST_DAYS = 30;

const restDaysText = (days: number) =>
  days === 1 ? '1 dia de descanso' : `${days} dias de descanso`;
const returnText = (days: number) => (days === 0 ? 'todo dia' : `volta sempre no ${days + 1}º dia`);

/** How the routine repeats: a number of rest days, or fixed days of the week. */
export function RecurrenceSection({ value, onChange, onChangeType }: Props) {
  const colors = useColors();
  const toggle = (weekday: number) => {
    if (value.type !== 'weekdays') return;
    const next = value.weekdays.includes(weekday)
      ? value.weekdays.filter((day) => day !== weekday)
      : [...value.weekdays, weekday];
    onChange({ type: 'weekdays', weekdays: next });
  };

  return (
    <View style={styles.section}>
      <AppText variant="caption" color={colors.textMuted}>
        Quando ela se repete
      </AppText>
      <Segmented options={[...TYPES]} value={value.type} onChange={onChangeType} />
      {value.type === 'rest_days' ? (
        <View style={styles.stepper}>
          <Stepper
            value={value.restDays}
            min={0}
            max={MAX_REST_DAYS}
            format={restDaysText}
            caption={returnText(value.restDays)}
            onChange={(restDays) => onChange({ type: 'rest_days', restDays })}
          />
        </View>
      ) : (
        <WeekdayButtons selected={value.weekdays} onToggle={toggle} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 5 },
  stepper: { marginTop: 3 },
});
