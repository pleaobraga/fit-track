import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { draftVariationLabels } from '@/domain/routines/recurrence';
import type { SetDraft } from '@/domain/routines/types';
import { workoutTitleParts } from '@/domain/workouts/titles';
import { useDb } from '@/db/DbProvider';
import { setExerciseLoadType, setExerciseMeasure } from '@/db/repositories/exercises';
import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { HeaderButton } from '@/ui/HeaderButton';
import { Icon } from '@/ui/Icon';
import { LOAD_TYPE_OPTIONS } from '@/ui/loadTypeOptions';
import { OptionSheet, type Option } from '@/ui/OptionSheet';
import { Screen } from '@/ui/Screen';
import { RoutineTitle } from '@/ui/RoutineTitle';
import { Tag } from '@/ui/Tag';
import { TopBar } from '@/ui/TopBar';

import { PlannedSetRow, PlannedSetsColumns } from './PlannedSetRow';
import { useRoutineEditorContext } from './RoutineEditorContext';

const PLANNED_SETS_SCREEN = 'Séries previstas';
const PLANNED_REPS_HINT =
  'Carga e repetições previstas são opcionais: servem de ponto de partida no primeiro treino.';
const PLANNED_TIME_HINT =
  'Carga e tempo previstos são opcionais: servem de ponto de partida no primeiro treino.';

const MEASURE_OPTIONS: Option<Measure>[] = [
  { value: 'reps', label: 'Repetições', icon: 'repeat' },
  { value: 'time', label: 'Tempo', icon: 'clock' },
];

type SetLabel = {
  /** "Aquecimento 1", "Trabalho 2": the whole word, for a screen reader. */
  full: string;
  /** "Aquec. 1", "Trab. 2": what the marker of the row says (mockup 139, option 1). */
  short: string;
};

/** Each kind is numbered on its own: "Aquecimento 1", "Trabalho 1", "Trabalho 2". */
function setLabels(sets: SetDraft[]): SetLabel[] {
  const seen = { warmup: 0, work: 0 };
  return sets.map((set) => {
    seen[set.kind] += 1;
    const warmup = set.kind === 'warmup';
    return {
      full: `${warmup ? 'Aquecimento' : 'Trabalho'} ${seen[set.kind]}`,
      short: `${warmup ? 'Aquec.' : 'Trab.'} ${seen[set.kind]}`,
    };
  });
}

/** The exercise's position in the variation, from the route's `itemId`; null when not a number. */
function parseItemIndex(itemId: string | string[] | undefined): number | null {
  const value = Array.isArray(itemId) ? itemId[0] : itemId;
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * The planned sets of one exercise of the routine being edited (mockup 92 · 2C): "✓ Pronto"
 * top-right like "✓ Salvar", single unified surface1 panel with fixed column header, scrollable
 * set rows, and "+ Aquecimento" / "+ Trabalho" permanently pinned in the panel's surface0 footer.
 */
export default function PlannedSetsScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const editor = useRoutineEditorContext();
  const router = useRouter();
  const params = useLocalSearchParams<{ itemId: string }>();
  const index = parseItemIndex(params.itemId);

  const { draft, selectedVariation } = editor;
  const exercises = draft.variations[selectedVariation]?.exercises ?? [];
  const exercise = index === null ? undefined : exercises[index];

  const db = useDb();
  const attempt = useAttempt(PLANNED_SETS_SCREEN);
  const [loadTypeOpen, setLoadTypeOpen] = useState(false);
  const [measureOpen, setMeasureOpen] = useState(false);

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
  // The routine with its variation as a tag, which goes under a name that leaves it no room
  // (mockup 140, C1).
  const title =
    draft.name.trim() === '' ? (
      'Nova ficha'
    ) : (
      <RoutineTitle
        testID="planned-sets-title"
        parts={workoutTitleParts({
          routineName: draft.name,
          variationIndex: selectedVariation,
          variationLabel: draftVariationLabels(draft)[selectedVariation] ?? '',
          variationCount: total,
        })}
        variant="heading"
        numberOfLines={1}
        tagWraps
      />
    );
  const labels = setLabels(exercise.sets);
  const measure = exercise.measure ?? 'reps';
  const loadType = exercise.loadType ?? 'total';

  const chooseLoadType = (next: LoadType) => {
    setLoadTypeOpen(false);
    if (next === loadType) return;
    const stored = attempt('trocar o tipo de carga', () =>
      setExerciseLoadType(db, exercise.exerciseId, next),
    );
    if (stored) editor.setLoadType(exercise.exerciseId, next);
  };

  const chooseMeasure = (next: Measure) => {
    setMeasureOpen(false);
    if (next === measure) return;
    const stored = attempt('trocar a medida', () =>
      setExerciseMeasure(db, exercise.exerciseId, next),
    );
    if (stored) editor.setMeasure(exercise.exerciseId, next);
  };

  return (
    <Screen>
      <TopBar
        title={title}
        onBack={() => router.back()}
        right={<HeaderButton label="Pronto" icon="check" onPress={() => router.back()} />}
      />
      <View style={styles.heading}>
        <View style={styles.name}>
          <AppText variant="title">{exercise.exerciseName}</AppText>
        </View>
        <Tag label={exercise.groupName} />
      </View>
      <AppText variant="caption" color={colors.textMuted} style={styles.hint}>
        {measure === 'time' ? PLANNED_TIME_HINT : PLANNED_REPS_HINT}
      </AppText>

      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <PlannedSetsColumns
            measure={measure}
            loadType={loadType}
            onPressLoadType={() => setLoadTypeOpen(true)}
            onPressMeasure={() => setMeasureOpen(true)}
          />
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.fill}
          contentContainerStyle={styles.rows}
          keyboardShouldPersistTaps="handled"
        >
          {exercise.sets.map((set, setIndex) => (
            <PlannedSetRow
              // The sets have no id of their own. A row holds the text typed in its load field, so
              // the key changes with the exercise and the number of sets: adding or removing a set
              // starts every row afresh, and no typed text can end up on another set.
              key={`${exercise.exerciseId}-${exercise.sets.length}-${setIndex}`}
              set={set}
              label={labels[setIndex]?.full ?? ''}
              shortLabel={labels[setIndex]?.short ?? ''}
              measure={measure}
              loadType={loadType}
              onChange={(patch) => editor.updateSet(index, setIndex, patch)}
              onRemove={() => editor.removeSet(index, setIndex)}
            />
          ))}
        </ScrollView>
        <View style={styles.panelFooter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aquecimento"
            onPress={() => editor.addSet(index, 'warmup')}
            style={({ pressed }) => [styles.addButton, styles.addWarmup, pressed && styles.pressed]}
          >
            <Icon name="plus" size={16} color={colors.warmupSet} />
            <AppText variant="label" color={colors.warmupSet} style={styles.addText}>
              Aquecimento
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Trabalho"
            onPress={() => editor.addSet(index, 'work')}
            style={({ pressed }) => [styles.addButton, styles.addWork, pressed && styles.pressed]}
          >
            <Icon name="plus" size={16} color={colors.workSet} />
            <AppText variant="label" color={colors.workSet} style={styles.addText}>
              Trabalho
            </AppText>
          </Pressable>
        </View>
      </View>

      <OptionSheet
        visible={loadTypeOpen}
        title="Tipo de carga"
        subtitle="Como você anota o peso deste exercício."
        options={LOAD_TYPE_OPTIONS}
        value={loadType}
        onSelect={chooseLoadType}
        onClose={() => setLoadTypeOpen(false)}
      />

      <OptionSheet
        visible={measureOpen}
        title="Como se mede"
        subtitle="Como você registra as séries deste exercício."
        options={MEASURE_OPTIONS}
        value={measure}
        onSelect={chooseMeasure}
        onClose={() => setMeasureOpen(false)}
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fill: { flex: 1 },
    heading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginTop: spacing.xs,
    },
    name: { flex: 1 },
    hint: { marginTop: 6 },
    panel: {
      flex: 1,
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    // The row of the column titles is 44 dp tall by itself (`PlannedSetsColumns`).
    panelHeader: {
      paddingHorizontal: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    rows: { paddingHorizontal: spacing.sm, paddingBottom: spacing.sm },
    panelFooter: {
      flexDirection: 'row',
      gap: spacing.sm,
      padding: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    addButton: {
      flex: 1,
      // 48 dp, the smallest touch (validation point F: grows 2 dp).
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: radius.md,
      borderWidth: 1,
    },
    addWarmup: {
      backgroundColor: colors.warmupSetTile,
      borderColor: colors.warmupSet,
    },
    addWork: {
      backgroundColor: colors.workSetTile,
      borderColor: colors.workSet,
    },
    addText: { fontFamily: fontFamilies.semiBold },
    pressed: { opacity: 0.75 },
  });
