import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View, type FlatList } from 'react-native';

import { ValidationError } from '@/db/types';
import type { RoutineDraft, RoutineExerciseDraft } from '@/domain/routines/types';
import { variationNameIndex } from '@/domain/routines/validate';
import { reportError } from '@/errors/reportError';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { HeaderButton } from '@/ui/HeaderButton';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { EditorExerciseList } from './EditorExerciseList';
import { EDITOR_SCREEN } from './editorScreen';
import { useRoutineEditorContext } from './RoutineEditorContext';
import { RoutineForm } from './RoutineForm';
import { RoutineMenu } from './RoutineMenu';
import { notifyRoutinesChanged } from './useRoutines';

/** A validation failure of the draft it was raised for; it goes away once the draft changes. */
type SaveError = { draft: RoutineDraft; field: string; message: string };

export default function RoutineEditorScreen() {
  const colors = useColors();
  const editor = useRoutineEditorContext();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id: string }>();
  const idSegment = (Array.isArray(params.id) ? params.id[0] : params.id) ?? 'new';

  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const listRef = useRef<FlatList<RoutineExerciseDraft>>(null);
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
        // The name fields are in the list's header: bring them back into view, on the variation
        // whose name failed.
        const variation = variationNameIndex(error.field);
        if (variation !== null) editor.selectVariation(variation);
        if (error.field === 'name' || variation !== null) {
          listRef.current?.scrollToOffset({ offset: 0, animated: true });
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
  // Shown while the draft is the one that failed, so only under the field of the selected variation.
  const variationNameError =
    shownError && variationNameIndex(shownError.field) === editor.selectedVariation
      ? shownError.message
      : undefined;
  const formError =
    shownError && shownError.field !== 'name' && variationNameIndex(shownError.field) === null
      ? shownError.message
      : undefined;
  const exercises = editor.draft.variations[editor.selectedVariation]?.exercises ?? [];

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
      {formError ? (
        // Outside the list, so it stays in view however far the list is scrolled.
        <View accessible accessibilityRole="alert" style={styles.error}>
          <AppText variant="label" color={colors.danger}>
            {formError}
          </AppText>
        </View>
      ) : null}
      <EditorExerciseList
        listRef={listRef}
        header={
          <RoutineForm
            nameError={nameError}
            variationNameError={variationNameError}
            onChangeName={editor.setName}
          />
        }
        exercises={exercises}
        onOpen={(index) => router.push(`/routines/${idSegment}/exercise/${index}`)}
        onMove={editor.moveExercise}
        onRemove={editor.removeExercise}
        onAdd={() =>
          picker.open({
            mode: 'multiple',
            exclude: exercises.map((exercise) => exercise.exerciseId),
          })
        }
      />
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

const styles = StyleSheet.create({ error: { paddingBottom: spacing.sm } });
