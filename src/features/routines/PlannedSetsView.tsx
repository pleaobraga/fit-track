import { useMemo, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { setExerciseLoadType, setExerciseMeasure } from '@/db/repositories/exercises';
import { getSettings, pauseDefaults as pauseDefaultsOf } from '@/db/repositories/settings';
import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { PARTS } from '@/domain/techniques/catalog';
import { addPart, removeParts, setPartValues } from '@/domain/techniques/ops';
import { fitSetTechnique } from '@/domain/techniques/rows';
import { plannedSummary } from '@/domain/techniques/summary';
import { partsLine } from '@/domain/techniques/text';
import type { Technique } from '@/domain/techniques/types';
import { useAttempt } from '@/errors/useAttempt';
import { MachineSettingsSheet } from '@/features/places/MachineSettingsSheet';
import { PlannedParts } from '@/features/techniques/PlannedParts';
import { TechniqueSheet, type TechniqueTab } from '@/features/techniques/TechniqueSheet';
import { SettingsBox } from '@/features/places/SettingsBox';
import { useMachineSettings } from '@/features/places/useMachineSettings';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ReadWhole } from '@/ui/fullText/ReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { HeaderButton } from '@/ui/HeaderButton';
import { Icon } from '@/ui/Icon';
import { LOAD_TYPE_OPTIONS } from '@/ui/loadTypeOptions';
import { OptionSheet, type Option } from '@/ui/OptionSheet';
import { Screen } from '@/ui/Screen';
import { NameWithTag } from '@/ui/NameWithTag';
import { TopBar } from '@/ui/TopBar';

import { PlannedSetRow, PlannedSetsColumns } from './PlannedSetRow';
import type { SetKind, SetPatch } from './routineDraftOps';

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

type Props = {
  /** The bar's title: the routine's, with its variation tag (mockup 92). */
  title: string | ReactElement;
  /** The place the list belongs to, on a pin line under the exercise's name; null in the routine itself. */
  placeName: string | null;
  exercise: RoutineExerciseDraft;
  /** Whose machine settings the box shows and edits: a place, or null for the default ("padrão"). */
  settingsPlaceId: string | null;
  /** For the errors: the screen that shows it. */
  screen: string;
  onAddSet: (kind: SetKind) => void;
  onUpdateSet: (setIndex: number, patch: SetPatch) => void;
  /** A set whose technique changed, with the numbers that follow from it. */
  onReplaceSet: (setIndex: number, set: SetDraft) => void;
  onRemoveSet: (setIndex: number) => void;
  /** After the exercise's load type was stored, so the list being edited follows it. */
  onLoadTypeChanged: (loadType: LoadType) => void;
  /** After the exercise's measure was stored, so the list being edited follows it. */
  onMeasureChanged: (measure: Measure) => void;
  onBack: () => void;
  onSave: () => void;
};

/**
 * The exercise of a routine list being edited (mockups 92 · 2C and 203 · 1): "✓ Salvar" top-right, the name
 * and group, the place's pin line at a place, the machine settings box (the default, "padrão", in the routine
 * itself) opening its sheet straight on the fields, and the unified panel of the planned sets with
 * "+ Aquecimento" / "+ Trabalho" pinned in its footer.
 */
export function PlannedSetsView({
  title,
  placeName,
  exercise,
  settingsPlaceId,
  screen,
  onAddSet,
  onUpdateSet,
  onReplaceSet,
  onRemoveSet,
  onLoadTypeChanged,
  onMeasureChanged,
  onBack,
  onSave,
}: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const attempt = useAttempt(screen);
  const [loadTypeOpen, setLoadTypeOpen] = useState(false);
  const [measureOpen, setMeasureOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useMachineSettings(exercise.exerciseId, settingsPlaceId, screen);
  const pauseDefaults = useMemo(() => pauseDefaultsOf(getSettings(db)), [db]);
  // The set whose technique sheet is open, and on which tab; the set whose "+" sheet is open.
  const [sheetFor, setSheetFor] = useState<{ index: number; tab: TechniqueTab } | null>(null);
  const [addFor, setAddFor] = useState<number | null>(null);
  // The sets whose parts are open in place (mockup 228 · opção 3), by index.
  const [openSets, setOpenSets] = useState<ReadonlySet<number>>(new Set());

  const labels = setLabels(exercise.sets);
  const measure = exercise.measure ?? 'reps';
  const loadType = exercise.loadType ?? 'total';

  const chooseLoadType = (next: LoadType) => {
    setLoadTypeOpen(false);
    if (next === loadType) return;
    const stored = attempt('trocar o tipo de carga', () =>
      setExerciseLoadType(db, exercise.exerciseId, next),
    );
    if (stored) onLoadTypeChanged(next);
  };

  const chooseMeasure = (next: Measure) => {
    setMeasureOpen(false);
    if (next === measure) return;
    const stored = attempt('trocar a medida', () =>
      setExerciseMeasure(db, exercise.exerciseId, next),
    );
    if (stored) onMeasureChanged(next);
  };

  // A set with a technique carries the summary of its parts: the first load, the repetitions summed.
  const replaceTechnique = (setIndex: number, set: SetDraft, technique: Technique | null) =>
    onReplaceSet(setIndex, fitSetTechnique({ ...set, technique: technique ?? undefined }, measure));
  // The row's own fields of a set in parts are those of its first part.
  const changeRow = (setIndex: number, set: SetDraft, patch: SetPatch) => {
    const technique = set.technique;
    if (!technique?.parts) {
      onUpdateSet(setIndex, patch);
      return;
    }
    let next = technique;
    if ('loadGrams' in patch) {
      const grams = patch.loadGrams ?? null;
      next = PARTS[technique.parts.kind].sameLoad
        ? {
            ...next,
            parts: {
              ...technique.parts,
              items: technique.parts.items.map((part) => ({ ...part, plannedLoadGrams: grams })),
            },
          }
        : setPartValues(next, 0, { plannedLoadGrams: grams });
    }
    if ('reps' in patch) next = setPartValues(next, 0, { plannedReps: patch.reps ?? null });
    replaceTechnique(setIndex, set, next);
  };
  // "Pronto" of the sheet. "Sem partes" (or "Tirar tudo") gives the row the numbers of the first part.
  const applySheet = (setIndex: number, technique: Technique | null) => {
    const set = exercise.sets[setIndex];
    if (!set) return;
    const restored =
      set.technique?.parts && !technique?.parts ? removeParts(set.technique).numbers : null;
    const base: SetDraft = restored
      ? { ...set, loadGrams: restored.plannedLoadGrams, reps: restored.plannedReps }
      : set;
    replaceTechnique(setIndex, base, technique);
  };
  const sheetSet = sheetFor === null ? undefined : exercise.sets[sheetFor.index];

  const wholeName = useCutFullText({
    kind: 'exercise',
    name: exercise.exerciseName,
    group: exercise.groupName,
  });

  return (
    <Screen>
      <TopBar
        title={title}
        onBack={onBack}
        right={<HeaderButton label="Salvar" icon="check" onPress={onSave} />}
      />
      {/* The title in up to two lines, the group tag below when it does not fit (mockup 220). */}
      {/* Cut, a tap on it shows the whole name (mockup 223). */}
      <ReadWhole open={wholeName.open} style={styles.heading}>
        <NameWithTag
          testID="planned-sets-exercise"
          gap={spacing.md}
          tag={exercise.groupName}
          onCutChange={wholeName.onCutChange}
          renderName={(slot) => (
            <AppText variant="title" {...slot}>
              {exercise.exerciseName}
            </AppText>
          )}
        />
      </ReadWhole>
      {placeName !== null ? (
        <View style={styles.placeLine} accessibilityLabel={`Local: ${placeName}`}>
          <Icon name="map-pin" size={14} color={colors.warmup} />
          <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
            {placeName}
          </AppText>
        </View>
      ) : null}
      <View style={styles.settings}>
        <SettingsBox
          shown={settings.shown}
          atPlace={settingsPlaceId !== null}
          onPress={() => setSettingsOpen(true)}
        />
      </View>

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
          {exercise.sets.map((set, setIndex) => {
            const canHaveTechnique = set.kind === 'work' && measure === 'reps';
            const technique = canHaveTechnique ? (set.technique ?? null) : null;
            const open = openSets.has(setIndex);
            const label = labels[setIndex]?.full ?? '';
            return (
              <PlannedSetRow
                // The sets have no id of their own. A row holds the text typed in its load field, so
                // the key changes with the exercise and the number of sets: adding or removing a set
                // starts every row afresh, and no typed text can end up on another set.
                key={`${exercise.exerciseId}-${exercise.sets.length}-${setIndex}`}
                // Open, the row's repetitions are those of the first part (closed: "10+4+3").
                set={
                  technique?.parts
                    ? { ...set, reps: technique.parts.items[0]?.plannedReps ?? null }
                    : set
                }
                label={label}
                shortLabel={labels[setIndex]?.short ?? ''}
                measure={measure}
                loadType={loadType}
                onChange={(patch) => changeRow(setIndex, set, patch)}
                onRemove={() => onRemoveSet(setIndex)}
                onPressMarker={
                  canHaveTechnique
                    ? () => setSheetFor({ index: setIndex, tab: 'parts' })
                    : undefined
                }
                repsText={technique?.parts && !open ? partsLine(technique, 'planned') : undefined}
                repsTotal={
                  technique?.parts
                    ? {
                        total: plannedSummary(technique)?.reps ?? null,
                        parts: technique.parts.items.length,
                      }
                    : undefined
                }
              >
                {technique ? (
                  <PlannedParts
                    technique={technique}
                    setLabel={label}
                    pauseDefaults={pauseDefaults}
                    open={open}
                    onToggle={() =>
                      setOpenSets((current) => {
                        const next = new Set(current);
                        if (next.has(setIndex)) next.delete(setIndex);
                        else next.add(setIndex);
                        return next;
                      })
                    }
                    onChange={(next) => replaceTechnique(setIndex, set, next)}
                    onAdd={() => setAddFor(setIndex)}
                  />
                ) : null}
              </PlannedSetRow>
            );
          })}
        </ScrollView>
        <View style={styles.panelFooter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aquecimento"
            onPress={() => onAddSet('warmup')}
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
            onPress={() => onAddSet('work')}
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

      <TechniqueSheet
        visible={sheetSet !== undefined}
        technique={sheetSet?.technique ?? null}
        numbers={{
          plannedLoadGrams: sheetSet?.loadGrams ?? null,
          plannedReps: sheetSet?.reps ?? null,
          loadGrams: null,
          reps: null,
        }}
        title={`Técnica da ${sheetFor ? (labels[sheetFor.index]?.short ?? '') : ''}`}
        subtitle={exercise.exerciseName}
        pauseDefaults={pauseDefaults}
        initialTab={sheetFor?.tab ?? 'parts'}
        onChange={(technique) => {
          if (sheetFor) applySheet(sheetFor.index, technique);
        }}
        onClose={() => setSheetFor(null)}
      />

      <OptionSheet
        visible={addFor !== null}
        title="Acrescentar"
        options={[
          { value: 'part', label: 'Parte', icon: 'plus' },
          { value: 'extra', label: 'Extra', icon: 'plus' },
        ]}
        onSelect={(choice) => {
          const index = addFor;
          setAddFor(null);
          if (index === null) return;
          const set = exercise.sets[index];
          if (choice === 'part' && set?.technique?.parts) {
            replaceTechnique(index, set, addPart(set.technique));
          } else {
            setSheetFor({ index, tab: choice === 'part' ? 'parts' : 'extras' });
          }
        }}
        onClose={() => setAddFor(null)}
      />

      <MachineSettingsSheet
        visible={settingsOpen}
        exerciseName={exercise.exerciseName}
        placeName={placeName}
        shown={settings.shown}
        onSave={settings.save}
        onClose={() => setSettingsOpen(false)}
        opensOnFields
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fill: { flex: 1 },
    heading: { marginTop: spacing.xs },
    placeLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs },
    settings: { marginTop: spacing.md },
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
