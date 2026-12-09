import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, type ReactElement } from 'react';

import { ValidationError } from '@/db/types';
import { reportError } from '@/errors/reportError';
import { PlannedSetsView } from '@/features/routines/PlannedSetsView';
import { useToast } from '@/ui/toast/useToast';

import { usePlaceRoutineEditorContext } from './PlaceRoutineEditorContext';
import { PlaceRoutineTitle, placeRoutineParams } from './PlaceRoutineTitle';

const SCREEN = 'Exercício no local';

/** The exercise's position in the list, from the route's `itemId`; null when not a number. */
function parseItemIndex(itemId: string | string[] | undefined): number | null {
  const value = Array.isArray(itemId) ? itemId[0] : itemId;
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * One exercise of a routine's list at a place (mockup 203 · 1): the pin line of the place, its machine
 * settings at the place ("do padrão" while it follows the default) and its planned sets there. "✓ Salvar"
 * saves the place's list at once and goes back; with nothing changed it only goes back.
 */
export default function PlaceExerciseScreen(): ReactElement | null {
  const editor = usePlaceRoutineEditorContext();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{
    itemId: string;
    placeId: string;
    routineId: string;
    variation: string;
  }>();
  const { placeId } = placeRoutineParams(params);
  const index = parseItemIndex(params.itemId);
  const exercise = index === null ? undefined : editor.exercises[index];

  // Going back is asked for once, however many times the screen renders on its way out.
  const leaving = useRef(false);
  const missing = exercise === undefined;
  useEffect(() => {
    if (!missing || leaving.current) return;
    leaving.current = true;
    router.back();
  }, [missing, router]);

  if (exercise === undefined || index === null || editor.draft === null) return null;

  const save = () => {
    if (!editor.dirty) {
      router.back();
      return;
    }
    try {
      editor.save();
    } catch (error) {
      if (error instanceof ValidationError) {
        toast.warn({ message: error.message });
        return;
      }
      reportError(error, { screen: SCREEN, action: 'salvar ficha no local' });
      return;
    }
    router.back();
    toast.show({ message: `Ficha salva para ${editor.placeName}` });
  };

  return (
    <PlannedSetsView
      title={
        <PlaceRoutineTitle
          draft={editor.draft}
          variationIndex={editor.variationIndex}
          testID="place-exercise-title"
        />
      }
      placeName={editor.placeName}
      exercise={exercise}
      settingsPlaceId={placeId}
      screen={SCREEN}
      onAddSet={(kind) => editor.addSet(index, kind)}
      onUpdateSet={(setIndex, patch) => editor.updateSet(index, setIndex, patch)}
      onReplaceSet={(setIndex, set) => editor.replaceSet(index, setIndex, set)}
      onRemoveSet={(setIndex) => editor.removeSet(index, setIndex)}
      onLoadTypeChanged={(next) => editor.setLoadType(exercise.exerciseId, next)}
      onMeasureChanged={(next) => editor.setMeasure(exercise.exerciseId, next)}
      onBack={() => router.back()}
      onSave={save}
    />
  );
}
