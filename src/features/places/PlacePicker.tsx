import { useState, type ReactElement } from 'react';

import type { Place } from '@/db/repositories/places';
import { formatIsoDayMonth } from '@/domain/dates';
import { NO_PLACE_KEY, NO_PLACE_LABEL, placeIdOf, placeKey } from '@/domain/places';
import { OptionSheet, type Option } from '@/ui/OptionSheet';

import { NewPlaceSheet } from './NewPlaceSheet';
import { usePlaces } from './usePlaces';

type Props = {
  visible: boolean;
  /** The place chosen now; null for "Sem local". */
  value: string | null;
  /** For the errors and the toasts: the screen that opened it. */
  screen: string;
  /** A place picked, created (it comes chosen), or null for "Sem local". The picker closes itself first. */
  onChoose: (place: Place | null) => void;
  /**
   * Asks to close: "Cancelar", the backdrop or back. It also fires right before `onChoose` after a
   * choice or a save, and when saving fails for a reason other than the name (so the error toast
   * is seen), so it does not mean "cancelled".
   */
  onClose: () => void;
};

/** The sheet of the place of a workout: the places, "Sem local" and "Novo local" (mockups 39 and 40). */
export function PlacePicker({ visible, value, screen, onChoose, onClose }: Props): ReactElement {
  const [creating, setCreating] = useState(false);
  const { places, create } = usePlaces(screen, visible);

  // Closed from outside while the new place sheet was open: the next opening starts at the list.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) setCreating(false);
  }

  const options: Option<string>[] = [
    ...places.map((place) => ({
      value: place.id,
      label: place.name,
      description:
        place.lastWorkoutDate === null
          ? undefined
          : `último treino: ${formatIsoDayMonth(place.lastWorkoutDate)}`,
    })),
    { value: NO_PLACE_KEY, label: NO_PLACE_LABEL },
  ];

  const choose = (key: string) => {
    const id = placeIdOf(key);
    const place = id === null ? null : (places.find((item) => item.id === id) ?? null);
    onClose();
    onChoose(place === null ? null : { id: place.id, name: place.name });
  };

  const save = (name: string) => {
    const result = create(name);
    if ('failed' in result) {
      // A name taken meanwhile is said on the sheet, which stays open. Any other failure closes both
      // sheets: the error toast is under them (they are Modals).
      if (result.failed === 'other') {
        setCreating(false);
        onClose();
      }
      return;
    }
    setCreating(false);
    onClose();
    onChoose(result.place);
  };

  return (
    <>
      <OptionSheet
        visible={visible && !creating}
        title="Local do treino"
        subtitle="Vem marcado o último local em que você treinou."
        options={options}
        value={placeKey(value)}
        action={{ label: 'Novo local', icon: 'plus', onPress: () => setCreating(true) }}
        onSelect={choose}
        onClose={onClose}
      />
      <NewPlaceSheet
        visible={visible && creating}
        takenNames={places.map((place) => place.name)}
        onSave={save}
        onClose={() => setCreating(false)}
      />
    </>
  );
}
