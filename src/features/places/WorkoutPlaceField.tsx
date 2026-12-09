import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { setWorkoutPlace, type Place } from '@/db/repositories/places';
import { useDb } from '@/db/DbProvider';
import { placeLabel } from '@/domain/places';
import type { Workout } from '@/domain/workouts/types';
import { useAttempt } from '@/errors/useAttempt';
import { notifyWorkoutsChanged } from '@/features/workout/useWorkout';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { CutText } from '@/ui/CutText';
import { Icon } from '@/ui/Icon';
import { useToast } from '@/ui/toast/useToast';

import { PlacePicker } from './PlacePicker';

type Props = {
  workout: Pick<Workout, 'id' | 'placeId' | 'placeName'>;
  /** For the errors and the toasts: the screen the field is on. */
  screen: string;
  /** Controlled open trigger (e.g. from the ••• menu of WorkoutDetailScreen). */
  open?: boolean;
  /**
   * Told whenever the sheet of the places opens or closes (also when it closes by a choice), so the
   * screen can ignore the second tap of a double tap on what its "Cancelar" was drawn over.
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * The screen's guard (see useFootGuard): when it says yes, a press on the field is ignored, so the
   * second tap of a double tap on "Cancelar" cannot reopen the sheet it just closed. Absent: never.
   */
  guarded?: () => boolean;
};

/**
 * The place of a workout (its place, or "sem local") in one line, as on "Conferir o treino"
 * (mockups 143 and 145): the pin tile, the name and the arrow. Pressing it opens the PlacePicker,
 * and the place picked is saved at once (setWorkoutPlace), with the toast "Local salvo".
 */
export function WorkoutPlaceField({
  workout,
  screen,
  open,
  onOpenChange,
  guarded,
}: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const toast = useToast();
  const attempt = useAttempt(screen);
  const [internalOpen, setInternalOpen] = useState(false);
  const picking = open ?? internalOpen;

  const setOpen = (next: boolean) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  // The picker closes itself (onClose) right before reporting the choice.
  // Held, a cut place name is shown whole (mockup 223).
  const whole = useCutFullText({ kind: 'place', name: placeLabel(workout.placeName) });

  const choose = (place: Place | null) => {
    const placeId = place?.id ?? null;
    if (placeId === workout.placeId) return;
    if (attempt('salvar local', () => setWorkoutPlace(db, workout.id, placeId))) {
      notifyWorkoutsChanged();
      toast.show({ message: 'Local salvo' });
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Local: ${placeLabel(workout.placeName)}`}
        onPress={() => {
          if (!guarded?.()) setOpen(true);
        }}
        onLongPress={whole.open}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.tile}>
          <Icon name="map-pin" size={16} color={colors.warmup} />
        </View>
        <CutText
          testID="workout-place-name"
          variant="body"
          numberOfLines={1}
          style={styles.name}
          boxStyle={styles.nameBox}
          onCutChange={whole.onCutChange}
        >
          {placeLabel(workout.placeName)}
        </CutText>
        <Icon name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      <PlacePicker
        visible={picking}
        value={workout.placeId}
        screen={screen}
        onChoose={choose}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 48,
      paddingLeft: 7,
      paddingRight: spacing.md,
      borderWidth: 1,
      borderColor: colors.line1,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
    },
    pressed: { backgroundColor: colors.surface2 },
    tile: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.warmupTile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nameBox: { flex: 1 },
    name: { fontFamily: fontFamilies.semiBold },
  });
