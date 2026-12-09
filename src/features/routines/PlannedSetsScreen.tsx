import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { draftVariationLabels } from '@/domain/routines/recurrence';
import { workoutTitleParts } from '@/domain/workouts/titles';
import { ValidationError } from '@/db/types';
import { reportError } from '@/errors/reportError';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';
import { useToast } from '@/ui/toast/useToast';

import { PlannedSetsView } from './PlannedSetsView';
import { useRoutineEditorContext } from './RoutineEditorContext';
import { notifyRoutinesChanged } from './useRoutines';

const PLANNED_SETS_SCREEN = 'Séries previstas';

/** The exercise's position in the variation, from the route's `itemId`; null when not a number. */
function parseItemIndex(itemId: string | string[] | undefined): number | null {
  const value = Array.isArray(itemId) ? itemId[0] : itemId;
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * One exercise of the routine being edited (mockups 92 · 2C and 203 · 5): its default machine settings and
 * its planned sets. "✓ Salvar" saves the whole routine as it is in the editor and goes back (decided on
 * 02/12/2026); in a routine never saved, or with nothing changed, it only goes back.
 */
export default function PlannedSetsScreen() {
  const editor = useRoutineEditorContext();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ itemId: string }>();
  const index = parseItemIndex(params.itemId);

  const { draft, selectedVariation } = editor;
  const exercises = draft.variations[selectedVariation]?.exercises ?? [];
  const exercise = index === null ? undefined : exercises[index];

  // Going back is asked for once, however many times the screen renders on its way out.
  const leaving = useRef(false);
  const missing = exercise === undefined;
  useEffect(() => {
    if (!missing || leaving.current) return;
    leaving.current = true;
    router.back();
  }, [missing, router]);

  if (exercise === undefined || index === null) return null;

  // The routine with its variation as a tag, which goes under a name that leaves it no room
  // (mockup 140, C1).
  const title =
    draft.name.trim() === '' ? (
      'Nova ficha'
    ) : (
      <TapRoutineTitle
        testID="planned-sets-title"
        parts={workoutTitleParts({
          routineName: draft.name,
          variationIndex: selectedVariation,
          variationLabel: draftVariationLabels(draft)[selectedVariation] ?? '',
          variationCount: draft.variations.length,
        })}
        variant="heading"
        numberOfLines={1}
        tagWraps
      />
    );

  const save = () => {
    if (editor.isNew || !editor.dirty) {
      router.back();
      return;
    }
    try {
      editor.save();
    } catch (error) {
      if (error instanceof ValidationError) {
        // The field with the problem is on the routine's own screen.
        toast.warn({ message: error.message });
        return;
      }
      reportError(error, { screen: PLANNED_SETS_SCREEN, action: 'salvar ficha' });
      return;
    }
    notifyRoutinesChanged();
    router.back();
    toast.show({ message: 'Ficha salva' });
  };

  return (
    <PlannedSetsView
      title={title}
      placeName={null}
      exercise={exercise}
      settingsPlaceId={null}
      screen={PLANNED_SETS_SCREEN}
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
