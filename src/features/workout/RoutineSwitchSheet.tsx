import { useContext } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { todayIsoDate } from '@/domain/dates';
import { relativeDayLabel } from '@/domain/planning/calendar';
import { byNextDate } from '@/domain/planning/order';
import type { StartOption } from '@/db/repositories/workoutQueries';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';
import { ToastLayer } from '@/ui/toast/ToastProvider';

type Props = {
  visible: boolean;
  options: StartOption[];
  /** For each routine, the next day it is planned (`yyyy-mm-dd`); a routine without one is left out. */
  nextDates: Record<string, string>;
  currentRoutineId: string;
  onSelect: (routineId: string) => void;
  onClose: () => void;
};

/**
 * What the row says under the routine name: "programada para terça", or nothing when no day is
 * known. The variation is not here: it is the tag beside the name (mockup 140, C4).
 */
function optionDetail(nextDate: string | undefined): string | null {
  if (nextDate === undefined) return null;
  return `programada para ${relativeDayLabel(nextDate, todayIsoDate())}`;
}

/**
 * "Qual ficha você vai fazer?": one row per routine that can be started, by the next planned day,
 * the current one marked.
 */
export function RoutineSwitchSheet({
  visible,
  options,
  nextDates,
  currentRoutineId,
  onSelect,
  onClose,
}: Props) {
  const styles = useThemedStyles(createStyles);
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset }]}>
        <AppText variant="heading" style={styles.title}>
          Qual ficha você vai fazer?
        </AppText>
        {/* The list scrolls inside the sheet; the title and "Cancelar" stay (mockup 218). */}
        <ScrollView
          testID="switch-sheet-scroll"
          style={styles.list}
          showsVerticalScrollIndicator={false}
        >
          <View accessibilityRole="radiogroup">
            {/* By the next planned day, like "Outras fichas" (point 5). */}
            {byNextDate(options, nextDates).map((option) => {
              const selected = option.routineId === currentRoutineId;
              const detail = optionDetail(nextDates[option.routineId]);
              return (
                <SwitchOption
                  key={option.routineId}
                  option={option}
                  detail={detail}
                  selected={selected}
                  onSelect={() => onSelect(option.routineId)}
                />
              );
            })}
          </View>
        </ScrollView>
        <View style={styles.cancel}>
          <Button label="Cancelar" variant="tonal" onPress={onClose} />
        </View>
      </View>
      <ToastLayer />
    </Modal>
  );
}

/** One routine to switch to; held, a cut name is shown whole (mockup 223). */
function SwitchOption({
  option,
  detail,
  selected,
  onSelect,
}: {
  option: StartOption;
  detail: string | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({ kind: 'routine', parts: option.titleParts });
  return (
    <Pressable
      testID={`switch-option-${option.routineId}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onSelect}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
    >
      <View testID={`switch-tile-${option.routineId}`} style={styles.tile}>
        <Icon name="routines" size={18} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <RoutineTitle
          testID={`switch-title-${option.routineId}`}
          parts={option.titleParts}
          variant="heading"
          numberOfLines={2}
          tagWraps
          onCutChange={whole.onCutChange}
        />
        {detail ? (
          <AppText variant="caption" color={colors.textMuted}>
            {detail}
          </AppText>
        ) : null}
      </View>
      {selected ? <Icon name="check" size={20} color={colors.accent} /> : null}
    </Pressable>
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
      maxHeight: '80%',
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    list: { flexShrink: 1 },
    // The title of the other sheets (mockup 176).
    title: { marginBottom: spacing.sm },
    option: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    pressed: { backgroundColor: colors.surface2 },
    // The routine tile of "Outras fichas" on the Treinos tab (mockups 76 and 176).
    tile: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, gap: 2 },
    cancel: { marginTop: spacing.lg },
  });
