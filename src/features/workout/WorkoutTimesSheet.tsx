import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { formatTime, parseIsoDate } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';

type Times = { startedAt: number; endedAt: number };

type Props = {
  visible: boolean;
  /** The day of the workout (`yyyy-mm-dd`): the times chosen are always on it. */
  date: string;
  startedAt: number | null;
  endedAt: number | null;
  onSave: (times: Times) => void;
  onClose: () => void;
};

const DEFAULT_HOUR = 12;

/** The chosen hour and minute, placed on the workout's day in local time. */
function onDay(date: string, picked: Date): number {
  const day = parseIsoDate(date);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    picked.getHours(),
    picked.getMinutes(),
  ).getTime();
}

type RowProps = { label: string; value: number | null; onPress: () => void };

/** "Início 18:18 >": a row that opens the system clock; "--:--" while nothing was chosen. */
function TimeRow({ label, value, onPress }: RowProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <AppText variant="body">{label}</AppText>
      <View style={styles.value}>
        <AppText variant="number" color={value === null ? colors.textMuted : colors.text}>
          {value === null ? '--:--' : formatTime(value)}
        </AppText>
        <Icon name="chevron-right" size={16} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

function TimesForm({ date, startedAt, endedAt, onSave, onClose }: Omit<Props, 'visible'>) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [start, setStart] = useState(startedAt);
  const [end, setEnd] = useState(endedAt);
  const canSave = start !== null && end !== null && end > start;

  const choose = (current: number | null, fallback: number | null, set: (time: number) => void) =>
    DateTimePickerAndroid.open({
      mode: 'time',
      is24Hour: true,
      value: new Date(
        current ??
          fallback ??
          new Date(parseIsoDate(date).setHours(DEFAULT_HOUR, 0, 0, 0)).getTime(),
      ),
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) set(onDay(date, picked));
      },
    });

  return (
    <>
      <AppText variant="title" style={styles.title}>
        Horário do treino
      </AppText>
      <TimeRow label="Início" value={start} onPress={() => choose(start, null, setStart)} />
      <TimeRow label="Fim" value={end} onPress={() => choose(end, start, setEnd)} />
      <AppText variant="caption" color={colors.textMuted} style={styles.note}>
        A duração passa a ser o intervalo entre início e fim.
      </AppText>
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button label="Cancelar" variant="outline" onPress={onClose} />
        </View>
        <View style={styles.button}>
          <Button
            label="Salvar"
            variant="primary"
            disabled={!canSave}
            onPress={() => {
              if (start !== null && end !== null && end > start) {
                onSave({ startedAt: start, endedAt: end });
              }
            }}
          />
        </View>
      </View>
    </>
  );
}

/**
 * "Horário do treino": the start and the end of an ended workout, each chosen on the system
 * clock and always placed on the day of the workout. "Salvar" stays off until both are set and
 * the end is after the start. The choices start from the times given each time the sheet opens.
 */
export function WorkoutTimesSheet({ visible, ...form }: Props) {
  const styles = useThemedStyles(createStyles);
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={form.onClose}
    >
      <Pressable
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={form.onClose}
        style={styles.backdrop}
      />
      <View style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset }]}>
        <TimesForm {...form} />
      </View>
      <ToastLayer />
    </Modal>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    title: { marginBottom: spacing.sm, fontFamily: fontFamilies.condensedSemiBold },
    row: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    pressed: { backgroundColor: colors.surface2 },
    value: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    note: { marginTop: spacing.md, fontFamily: fontFamilies.regular },
    buttons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
    button: { flex: 1 },
  });
