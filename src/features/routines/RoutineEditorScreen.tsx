import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View, type FlatList } from 'react-native';

import { ValidationError } from '@/db/types';
import {
  automaticVariationLabel,
  draftVariationLabels,
  VARIATION_NAME_MAX_LENGTH,
} from '@/domain/routines/recurrence';
import type { RoutineDraft } from '@/domain/routines/types';
import { variationNameIndex } from '@/domain/routines/validate';
import { reportError } from '@/errors/reportError';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { HeaderButton } from '@/ui/HeaderButton';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { EditorExerciseList, type ExerciseListRow } from './EditorExerciseList';
import { EDITOR_SCREEN } from './editorScreen';
import { useRoutineEditorContext } from './RoutineEditorContext';
import { RoutineForm } from './RoutineForm';
import { RoutineMenu } from './RoutineMenu';
import { notifyRoutinesChanged } from './useRoutines';
import { VariationTabs } from './VariationTabs';

/** A validation failure of the draft it was raised for; it goes away once the draft changes. */
type SaveError = { draft: RoutineDraft; field: string; message: string };
type EditorTab = 'details' | 'exercises';

export default function RoutineEditorScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const editor = useRoutineEditorContext();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id: string }>();
  const idSegment = (Array.isArray(params.id) ? params.id[0] : params.id) ?? 'new';

  const [tab, setTab] = useState<EditorTab>('details');
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const listRef = useRef<FlatList<ExerciseListRow>>(null);
  const picker = usePickerResult((ids) => {
    try {
      editor.addExercises(ids);
    } catch (error) {
      reportError(error, { screen: EDITOR_SCREEN, action: 'adicionar exercícios' });
    }
  });

  const { dirty, notFound } = editor;
  // The hardware back button only asks while this screen is the one in front.
  useFocusEffect(
    useCallback(() => {
      if (!dirty) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setConfirmingExit(true);
        return true;
      });
      return () => subscription.remove();
    }, [dirty]),
  );

  const reportedMissing = useRef(false);
  useEffect(() => {
    if (!notFound || reportedMissing.current) return;
    reportedMissing.current = true;
    reportError(new Error(`Routine not found: ${idSegment}`), {
      screen: EDITOR_SCREEN,
      action: 'abrir ficha',
    });
    router.back();
  }, [notFound, idSegment, router]);

  if (notFound) {
    return (
      <Screen>
        <TopBar title="Editar ficha" onBack={() => router.back()} />
      </Screen>
    );
  }

  const goBack = () => (dirty ? setConfirmingExit(true) : router.back());

  const save = () => {
    if (!dirty && !editor.isNew) {
      toast.warn({ message: 'Nada mudou' });
      return;
    }
    try {
      editor.save();
    } catch (error) {
      if (error instanceof ValidationError) {
        setSaveError({ draft: editor.draft, field: error.field, message: error.message });
        const variation = variationNameIndex(error.field);
        if (variation !== null) {
          editor.selectVariation(variation);
          setTab('exercises');
          listRef.current?.scrollToOffset({ offset: 0, animated: true });
        } else if (error.field === 'name' || error.field === 'recurrence') {
          setTab('details');
        } else {
          setTab('exercises');
        }
      } else {
        reportError(error, { screen: EDITOR_SCREEN, action: 'salvar ficha' });
      }
      return;
    }
    notifyRoutinesChanged();
    router.back();
    toast.show({ message: 'Ficha salva' });
  };

  const shownError = saveError?.draft === editor.draft ? saveError : null;
  const nameError = shownError?.field === 'name' ? shownError.message : undefined;
  const variationNameError =
    shownError && variationNameIndex(shownError.field) === editor.selectedVariation
      ? shownError.message
      : undefined;
  const formError =
    shownError && shownError.field !== 'name' && variationNameIndex(shownError.field) === null
      ? shownError.message
      : undefined;
  const { draft, selectedVariation } = editor;
  const exercises = draft.variations[selectedVariation]?.exercises ?? [];
  const total = draft.variations.length;
  const typedName = draft.variations[selectedVariation]?.name;
  const variationLabel = draftVariationLabels(draft)[selectedVariation];
  const listTitle =
    editor.variationsOn && variationLabel
      ? `EXERCÍCIOS DA VARIAÇÃO ${variationLabel.toUpperCase()}`
      : 'EXERCÍCIOS';

  const tabOptions: { value: EditorTab; label: string }[] = [
    { value: 'details', label: 'Detalhes' },
    { value: 'exercises', label: `Exercícios (${exercises.length})` },
  ];

  const variationHeader = editor.variationsOn ? (
    <View style={styles.variationCard}>
      <AppText variant="caption" color={colors.textMuted}>
        Variações de ficha
      </AppText>
      <VariationTabs
        labels={draftVariationLabels(draft)}
        selected={selectedVariation}
        onSelect={editor.selectVariation}
        onDuplicate={editor.duplicateVariation}
        onRemove={editor.removeVariation}
      />
      <View style={styles.variationName}>
        <TextField
          label="Nome desta variação"
          maxLength={VARIATION_NAME_MAX_LENGTH}
          value={typedName ?? automaticVariationLabel(draft.name, selectedVariation, total)}
          error={variationNameError}
          onChangeText={(text) => editor.setVariationName(selectedVariation, text)}
        />
      </View>
    </View>
  ) : undefined;

  return (
    <Screen>
      <TopBar
        title={editor.isNew ? 'Nova ficha' : 'Editar ficha'}
        onBack={goBack}
        right={
          <>
            {editor.routineId !== null ? (
              <RoutineMenu routineId={editor.routineId} used={editor.used} dirty={editor.dirty} />
            ) : null}
            <HeaderButton label="Salvar" icon="check" onPress={save} />
          </>
        }
      />
      <View style={styles.tabs}>
        <Segmented options={tabOptions} value={tab} onChange={setTab} />
      </View>
      {formError ? (
        // Outside the list, so it stays in view however far the list is scrolled.
        <View accessible accessibilityRole="alert" style={styles.error}>
          <AppText variant="label" color={colors.danger}>
            {formError}
          </AppText>
        </View>
      ) : null}
      {tab === 'details' ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.fill}
          contentContainerStyle={styles.detailsContent}
          keyboardShouldPersistTaps="handled"
        >
          <RoutineForm nameError={nameError} onChangeName={editor.setName} />
        </ScrollView>
      ) : (
        <EditorExerciseList
          listRef={listRef}
          header={variationHeader}
          title={listTitle}
          exercises={exercises}
          onOpen={(index) => router.push(`/routines/${idSegment}/exercise/${index}`)}
          onMove={editor.moveExercise}
          onRemove={editor.removeExercise}
          groups={editor}
          onAdd={() =>
            picker.open({
              mode: 'multiple',
              exclude: exercises.map((exercise) => exercise.exerciseId),
            })
          }
        />
      )}
      <ConfirmDialog
        visible={confirmingExit}
        title="Sair sem salvar?"
        message="As mudanças feitas nesta ficha serão perdidas."
        confirmLabel="Sair"
        cancelLabel="Continuar editando"
        danger
        onConfirm={() => {
          setConfirmingExit(false);
          router.back();
        }}
        onCancel={() => setConfirmingExit(false)}
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fill: { flex: 1 },
    tabs: { marginBottom: spacing.md },
    error: { paddingBottom: spacing.sm },
    detailsContent: { paddingBottom: spacing.xl },
    variationCard: {
      gap: 6,
      marginBottom: spacing.md,
      padding: spacing.md,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    variationName: { paddingTop: spacing.xs },
  });
