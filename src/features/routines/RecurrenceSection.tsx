import { StyleSheet, View } from 'react-native';

import type { Recurrence } from '@/domain/routines/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, type ColorPalette } from '@/theme/tokens';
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
  const styles = useThemedStyles(createStyles);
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
        // − , + and the number sit in a recessed well (mockups 88 and 153).
        <View testID="rest-days-well" style={styles.stepper}>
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

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    section: { gap: 5 },
    stepper: {
      marginTop: 3,
      padding: 6,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
  });
