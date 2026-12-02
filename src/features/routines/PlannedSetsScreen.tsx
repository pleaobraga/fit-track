import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { draftVariationLabels } from '@/domain/routines/recurrence';
import type { SetDraft } from '@/domain/routines/types';
import { workoutTitle } from '@/domain/workouts/titles';
import { reportError } from '@/errors/reportError';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';
import { TopBar } from '@/ui/TopBar';

import { OutlinedAction } from './OutlinedAction';
import { PlannedSetRow, PlannedSetsColumns } from './PlannedSetRow';
import { useRoutineEditorContext } from './RoutineEditorContext';

const PLANNED_SETS_SCREEN = 'Séries previstas';
const PLANNED_REPS_HINT =
  'Carga e repetições previstas são opcionais: servem de ponto de partida no primeiro treino.';
const PLANNED_TIME_HINT =
  'Carga e tempo previstos são opcionais: servem de ponto de partida no primeiro treino.';

/** "Aquecimento 1", "Trabalho 1", "Trabalho 2": each kind is numbered on its own. */
function setLabels(sets: SetDraft[]): string[] {
  const seen = { warmup: 0, work: 0 };
  return sets.map((set) => {
    seen[set.kind] += 1;
    return `${set.kind === 'warmup' ? 'Aquecimento' : 'Trabalho'} ${seen[set.kind]}`;
  });
}

/** The exercise's position in the variation, from the route's `itemId`; null when not a number. */
function parseItemIndex(itemId: string | string[] | undefined): number | null {
  const value = Array.isArray(itemId) ? itemId[0] : itemId;
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * The planned sets of one exercise of the routine being edited. Nothing here is saved: it changes
 * the editor's draft, which "Salvar" on the editor screen writes to the database.
 */
export default function PlannedSetsScreen() {
  const editor = useRoutineEditorContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ itemId: string }>();
  const index = parseItemIndex(params.itemId);

  const { draft, selectedVariation } = editor;
  const exercises = draft.variations[selectedVariation]?.exercises ?? [];
  const exercise = index === null ? undefined : exercises[index];

  const picker = usePickerResult((ids) => {
    const [id] = ids;
    if (id === undefined || index === null) return;
    try {
      editor.replaceExercise(index, id);
    } catch (error) {
      reportError(error, { screen: PLANNED_SETS_SCREEN, action: 'trocar exercício' });
    }
  });

  // Going back is asked for once, however many times the screen renders on its way out.
  const leaving = useRef(false);
  const missing = exercise === undefined;
  useEffect(() => {
    if (!missing || leaving.current) return;
    leaving.current = true;
    router.back();
  }, [missing, router]);

  if (exercise === undefined || index === null) return null;

  const total = draft.variations.length;
  const title =
    draft.name.trim() === ''
      ? 'Nova ficha'
      : workoutTitle({
          routineName: draft.name,
          variationIndex: selectedVariation,
          variationLabel: draftVariationLabels(draft)[selectedVariation] ?? '',
          variationCount: total,
        });
  const labels = setLabels(exercise.sets);
  const measure = exercise.measure ?? 'reps';
  const loadType = exercise.loadType ?? 'total';

  const takeOff = () => {
    leaving.current = true;
    editor.removeExercise(index);
    router.back();
  };

  return (
    <Screen>
      <TopBar title={title} onBack={() => router.back()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.fill}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heading}>
          <View style={styles.name}>
            <AppText variant="title">{exercise.exerciseName}</AppText>
          </View>
          <Tag label={exercise.groupName} />
        </View>
        <AppText variant="caption" color={colors.textMuted} style={styles.hint}>
          {measure === 'time' ? PLANNED_TIME_HINT : PLANNED_REPS_HINT}
        </AppText>
        <View style={styles.actions}>
          <OutlinedAction
            label="Trocar exercício"
            icon="swap"
            borderColor={colors.line2}
            onPress={() =>
              picker.open({
                mode: 'single',
                exclude: exercises.map((item) => item.exerciseId),
              })
            }
          />
          <OutlinedAction
            label="Tirar da ficha"
            icon="trash"
            color={colors.danger}
            onPress={takeOff}
          />
        </View>
        <PlannedSetsColumns measure={measure} loadType={loadType} />
        {exercise.sets.map((set, setIndex) => (
          <PlannedSetRow
            // The sets have no id of their own. A row holds the text typed in its load field, so
            // the key changes with the exercise and the number of sets: adding or removing a set
            // starts every row afresh, and no typed text can end up on another set.
            key={`${exercise.exerciseId}-${exercise.sets.length}-${setIndex}`}
            set={set}
            label={labels[setIndex] ?? ''}
            measure={measure}
            loadType={loadType}
            onChange={(patch) => editor.updateSet(index, setIndex, patch)}
            onRemove={() => editor.removeSet(index, setIndex)}
          />
        ))}
        <View style={styles.add}>
          <OutlinedAction
            label="Aquecimento"
            icon="plus"
            color={colors.warmup}
            fill
            onPress={() => editor.addSet(index, 'warmup')}
          />
          <OutlinedAction
            label="Trabalho"
            icon="plus"
            color={colors.accent}
            fill
            onPress={() => editor.addSet(index, 'work')}
          />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Pronto" icon="check" variant="primary" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: spacing.lg },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  name: { flex: 1 },
  hint: { marginTop: 7 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  add: { flexDirection: 'row', gap: 10, marginTop: 14 },
  footer: { paddingTop: spacing.md },
});
