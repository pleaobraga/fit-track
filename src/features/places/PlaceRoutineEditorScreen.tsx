import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { BackHandler, StyleSheet, View, type FlatList } from 'react-native';

import { ValidationError } from '@/db/types';
import { draftVariationLabels, showsVariations } from '@/domain/routines/recurrence';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { reportError } from '@/errors/reportError';
import { usePickerResult } from '@/features/exercises/pickerResult';
import { EditorExerciseList, type ExerciseListRow } from '@/features/routines/EditorExerciseList';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { HeaderButton } from '@/ui/HeaderButton';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { PlaceField } from './PlaceField';
import { usePlaceRoutineEditorContext } from './PlaceRoutineEditorContext';
import { PlaceRoutineTitle, placeRoutineParams } from './PlaceRoutineTitle';

export const PLACE_ROUTINE_EDITOR_SCREEN = 'Ficha neste local';

/** A validation failure of the list it was raised for; it goes away once the list changes. */
type SaveError = { exercises: RoutineExerciseDraft[]; message: string };

/**
 * "Mudar a ficha neste local" (mockup 203 · 1): the list of one variation at a place, as the routine's own
 * editor shows it (drag by the grip, tap to open the exercise, swipe to take off, "Adicionar exercício"),
 * under the place field without arrow and the line that the change is for this place only. "✓ Salvar" saves
 * the place's list; the routine itself never changes here.
 */
export default function PlaceRoutineEditorScreen(): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const editor = usePlaceRoutineEditorContext();
  const router = useRouter();
  const toast = useToast();
  const { placeId, routineId, variationIndex } = placeRoutineParams(useLocalSearchParams());
  const listRef = useRef<FlatList<ExerciseListRow>>(null);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const picker = usePickerResult((ids) => {
    try {
      editor.addExercises(ids);
    } catch (error) {
      reportError(error, { screen: PLACE_ROUTINE_EDITOR_SCREEN, action: 'adicionar exercícios' });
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
    reportError(new Error(`Place list not found: ${placeId} ${routineId} ${variationIndex}`), {
      screen: PLACE_ROUTINE_EDITOR_SCREEN,
      action: 'abrir ficha no local',
    });
    router.back();
  }, [notFound, placeId, routineId, variationIndex, router]);

  if (editor.draft === null) {
    return (
      <Screen>
        <TopBar title="Ficha" onBack={() => router.back()} />
      </Screen>
    );
  }
  const draft = editor.draft;

  const goBack = () => (dirty ? setConfirmingExit(true) : router.back());

  const save = () => {
    if (!dirty) {
      toast.warn({ message: 'Nada mudou' });
      return;
    }
    try {
      editor.save();
    } catch (error) {
      if (error instanceof ValidationError) {
        setSaveError({ exercises: editor.exercises, message: error.message });
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
      } else {
        reportError(error, {
          screen: PLACE_ROUTINE_EDITOR_SCREEN,
          action: 'salvar ficha no local',
        });
      }
      return;
    }
    router.back();
    toast.show({ message: `Ficha salva para ${editor.placeName}` });
  };

  const shownError = saveError?.exercises === editor.exercises ? saveError.message : null;
  const label = draftVariationLabels(draft)[variationIndex];
  const listTitle =
    showsVariations(draft) && label
      ? `EXERCÍCIOS DA VARIAÇÃO ${label.toUpperCase()}`
      : 'EXERCÍCIOS';

  const header = (
    <View style={styles.place}>
      <PlaceField name={editor.placeName} />
      <View style={styles.note}>
        <Icon name="info" size={14} color={colors.textMuted} />
        <AppText variant="caption" color={colors.textMuted} style={styles.noteText}>
          Muda só neste local. A ficha padrão fica igual.
        </AppText>
      </View>
    </View>
  );

  return (
    <Screen>
      <TopBar
        title={
          <PlaceRoutineTitle
            draft={draft}
            variationIndex={variationIndex}
            testID="place-routine-editor-title"
          />
        }
        onBack={goBack}
        right={<HeaderButton label="Salvar" icon="check" onPress={save} />}
      />
      {shownError !== null ? (
        // Outside the list, so it stays in view however far the list is scrolled.
        <View accessible accessibilityRole="alert" style={styles.error}>
          <AppText variant="label" color={colors.danger}>
            {shownError}
          </AppText>
        </View>
      ) : null}
      <EditorExerciseList
        listRef={listRef}
        header={header}
        title={listTitle}
        exercises={editor.exercises}
        onOpen={(index) =>
          router.push(`/place-routine/${placeId}/${routineId}/${variationIndex}/exercise/${index}`)
        }
        onMove={editor.moveExercise}
        onRemove={editor.removeExercise}
        groups={editor}
        onAdd={() =>
          picker.open({
            mode: 'multiple',
            exclude: editor.exercises.map((exercise) => exercise.exerciseId),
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

const createStyles = (_colors: ColorPalette) =>
  StyleSheet.create({
    error: { paddingBottom: spacing.sm },
    place: { gap: spacing.sm, marginBottom: spacing.sm },
    note: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.xs },
    noteText: { flex: 1 },
  });
