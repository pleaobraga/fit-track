import { useState, type ReactElement } from 'react';

import { setWorkoutPlace, type Place } from '@/db/repositories/places';
import { useDb } from '@/db/DbProvider';
import { placeLabel } from '@/domain/places';
import type { Workout } from '@/domain/workouts/types';
import { useAttempt } from '@/errors/useAttempt';
import { Fact } from '@/features/workout/Fact';
import { notifyWorkoutsChanged } from '@/features/workout/useWorkout';
import { useColors } from '@/theme/ThemeProvider';
import { useToast } from '@/ui/toast/useToast';

import { PlacePicker } from './PlacePicker';

type Props = {
  workout: Pick<Workout, 'id' | 'placeId' | 'placeName'>;
  /** For the errors and the toasts: the screen the field is on. */
  screen: string;
  /** Draws the place field as a recessed surface0 tactile block (mockups 80 and 83). */
  well?: boolean;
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
 * The fact "Local" of a workout (its place, or "sem local"), with the pencil: pressing it opens the
 * PlacePicker, and the place picked is saved at once (setWorkoutPlace), with the toast "Local salvo".
 */
export function WorkoutPlaceField({
  workout,
  screen,
  well = false,
  open,
  onOpenChange,
  guarded,
}: Props): ReactElement {
  const colors = useColors();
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
      <Fact
        label="Local"
        icon="map-pin"
        iconColor={well ? colors.warmup : undefined}
        well={well}
        onPress={() => {
          if (!guarded?.()) setOpen(true);
        }}
        numberOfLines={1}
      >
        {placeLabel(workout.placeName)}
      </Fact>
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
