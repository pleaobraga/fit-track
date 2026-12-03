import { useContext } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { todayIsoDate } from '@/domain/dates';
import { relativeDayLabel } from '@/domain/planning/calendar';
import { hasCustomVariationName, variationMention } from '@/domain/workouts/titles';
import type { StartOption } from '@/db/repositories/workoutQueries';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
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
 * What the row says under the routine name: "programada para terça, variação B1" or
 * "programada para hoje, Foco peito", without the variation for a routine that has only one (unless
 * the user named it) and without the day when none is known.
 */
function optionDetail(option: StartOption, nextDate: string | undefined): string | null {
  const parts: string[] = [];
  if (nextDate !== undefined) {
    parts.push(`programada para ${relativeDayLabel(nextDate, todayIsoDate())}`);
  }
  if (option.variationCount > 1 || hasCustomVariationName(option)) {
    parts.push(variationMention(option));
  }
  return parts.length > 0 ? parts.join(', ') : null;
}

/** "Qual ficha você vai fazer?": one row per routine that can be started, the current one marked. */
export function RoutineSwitchSheet({
  visible,
  options,
  nextDates,
  currentRoutineId,
  onSelect,
  onClose,
}: Props) {
  const colors = useColors();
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
        <AppText variant="title" style={styles.title}>
          Qual ficha você vai fazer?
        </AppText>
        <View accessibilityRole="radiogroup">
          {options.map((option) => {
            const selected = option.routineId === currentRoutineId;
            const detail = optionDetail(option, nextDates[option.routineId]);
            return (
              <Pressable
                key={option.routineId}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => onSelect(option.routineId)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <View style={styles.tile}>
                  <Icon name="routines" size={20} color={colors.textSecondary} />
                </View>
                <View style={styles.text}>
                  <AppText variant="heading" numberOfLines={1}>
                    {option.routineName}
                  </AppText>
                  {detail ? (
                    <AppText variant="caption" color={colors.textMuted}>
                      {detail}
                    </AppText>
                  ) : null}
                </View>
                {selected ? <Icon name="check" size={20} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.cancel}>
          <Button label="Cancelar" variant="tonal" onPress={onClose} />
        </View>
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
      maxHeight: '80%',
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    title: { marginBottom: spacing.sm, fontFamily: fontFamilies.condensedSemiBold },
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
    tile: {
      width: 44,
      height: 44,
      borderRadius: radius.lg,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, gap: 2 },
    cancel: { marginTop: spacing.lg },
  });
