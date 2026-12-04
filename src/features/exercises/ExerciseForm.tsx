import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import {
  archiveExercise,
  saveExercise,
  unarchiveExercise,
  type ExerciseDetail,
  type SaveExerciseInput,
} from '@/db/repositories/exercises';
import type { MuscleGroup } from '@/db/repositories/muscleGroups';
import { ValidationError } from '@/db/types';
import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { HeaderButton } from '@/ui/HeaderButton';
import { Menu } from '@/ui/Menu';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { GroupPicker, type GroupChoice } from './GroupPicker';
import { notifyExerciseCreated } from './pickerResult';
import { UsedInNote } from './UsedInNote';
import { notifyExercisesChanged } from './useExercises';

const SCREEN = 'Cadastro de exercício';

type Props = {
  groups: MuscleGroup[];
  /** The exercise being edited; `null` for a new one. */
  exercise: ExerciseDetail | null;
  /** The name a new exercise starts with. */
  initialName: string;
};

const MEASURE_OPTIONS: { value: Measure; label: string }[] = [
  { value: 'reps', label: 'Repetições' },
  { value: 'time', label: 'Tempo' },
];

const LOAD_TYPE_OPTIONS: { value: LoadType; label: string }[] = [
  { value: 'total', label: 'Peso total' },
  { value: 'per_side', label: 'Cada lado' },
];

type Errors = { name?: string; group?: string };

function sameChoice(a: GroupChoice, b: GroupChoice): boolean {
  if (a === null || b === null) return a === b;
  return a.type === 'group' && b.type === 'group' ? a.id === b.id : a.type === b.type;
}

/** The group to save. With nothing chosen, an empty id makes the repository ask for a group. */
function groupInput(choice: GroupChoice, newGroupName: string): SaveExerciseInput['group'] {
  if (choice?.type === 'group') return { id: choice.id };
  if (choice?.type === 'other') return { newName: newGroupName };
  return { id: '' };
}

export function ExerciseForm({ groups, exercise, initialName }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);

  const savedName = exercise?.name ?? '';
  const savedMeasure: Measure = exercise?.measure ?? 'reps';
  const savedLoadType: LoadType = exercise?.loadType ?? 'total';
  const savedChoice: GroupChoice = exercise ? { type: 'group', id: exercise.group.id } : null;
  const [name, setName] = useState(exercise?.name ?? initialName);
  const [measure, setMeasure] = useState<Measure>(savedMeasure);
  const [loadType, setLoadType] = useState<LoadType>(savedLoadType);
  const [choice, setChoice] = useState<GroupChoice>(savedChoice);
  const [newGroupName, setNewGroupName] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  // What "Sair" in the "Sair sem salvar?" dialog does: go back, or archive (which also goes back).
  const [pendingExit, setPendingExit] = useState<'back' | 'archive' | null>(null);

  const hasChanges =
    name !== savedName ||
    measure !== savedMeasure ||
    loadType !== savedLoadType ||
    !sameChoice(choice, savedChoice);

  useEffect(() => {
    if (!hasChanges) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setPendingExit('back');
      return true;
    });
    return () => subscription.remove();
  }, [hasChanges]);

  const goBack = () => {
    if (hasChanges) {
      setPendingExit('back');
    } else {
      router.back();
    }
  };

  const save = () => {
    let saved: { id: string };
    try {
      saved = saveExercise(db, {
        id: exercise?.id,
        name,
        measure,
        loadType,
        group: groupInput(choice, newGroupName),
      });
    } catch (error) {
      if (error instanceof ValidationError && (error.field === 'name' || error.field === 'group')) {
        setErrors({ [error.field]: error.message });
      } else {
        reportError(error, { screen: SCREEN, action: 'salvar exercício' });
      }
      return;
    }
    // An exercise created from the picker comes back checked there; nobody listens otherwise.
    if (!exercise) notifyExerciseCreated(saved.id);
    router.back();
    toast.show({ message: 'Exercício salvo' });
  };

  const archive = (id: string) => {
    if (!attempt('arquivar exercício', () => archiveExercise(db, id))) return;
    router.back();
    toast.show({
      message: 'Exercício arquivado',
      action: { label: 'Desfazer', onPress: () => undoArchive(id) },
    });
  };

  /** "Arquivar" drops unsaved edits, so with any it first asks, like leaving does. */
  const requestArchive = (id: string) => {
    if (hasChanges) {
      setPendingExit('archive');
    } else {
      archive(id);
    }
  };

  const undoArchive = (id: string) => {
    if (!attempt('desfazer arquivamento', () => unarchiveExercise(db, id))) return;
    notifyExercisesChanged();
    toast.show({ message: 'Exercício reativado' });
  };

  return (
    <Screen scroll>
      <TopBar
        title={exercise ? 'Editar exercício' : 'Novo exercício'}
        onBack={goBack}
        right={
          <>
            {exercise ? (
              <Menu
                items={[
                  {
                    label: 'Arquivar',
                    icon: 'archive',
                    onPress: () => requestArchive(exercise.id),
                  },
                ]}
              />
            ) : null}
            <HeaderButton label="Salvar" icon="check" onPress={save} />
          </>
        }
      />
      <View style={styles.fields}>
        <View style={styles.card}>
          <TextField
            label="Nome"
            value={name}
            placeholder="Nome do exercício"
            error={errors.name}
            onChangeText={(text) => {
              setName(text);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
          <GroupPicker
            groups={groups}
            choice={choice}
            onChoose={(next) => {
              setChoice(next);
              setErrors((current) => ({ ...current, group: undefined }));
            }}
            newGroupName={newGroupName}
            onChangeNewGroupName={(text) => {
              setNewGroupName(text);
              setErrors((current) => ({ ...current, group: undefined }));
            }}
            error={errors.group}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.measure}>
            <AppText variant="caption" color={colors.textMuted}>
              Como se mede
            </AppText>
            <Segmented options={MEASURE_OPTIONS} value={measure} onChange={setMeasure} />
          </View>
          <View style={styles.measure}>
            <AppText variant="caption" color={colors.textMuted}>
              Tipo de carga
            </AppText>
            <Segmented options={LOAD_TYPE_OPTIONS} value={loadType} onChange={setLoadType} />
            {loadType === 'per_side' ? (
              <AppText variant="caption" color={colors.textMuted}>
                Você anota o peso de um lado só; o app conta em dobro no trabalho.
              </AppText>
            ) : null}
          </View>
        </View>
      </View>
      {exercise ? (
        <>
          <UsedInNote usages={exercise.usedIn} workoutCount={exercise.workoutCount} />
          <AppText variant="caption" color={colors.textMuted} style={styles.hint}>
            Mudar o nome ou o grupo vale para todo o histórico deste exercício. Para tirá-lo das
            listas sem perder o histórico, use &quot;Arquivar&quot; no menu de três pontos.
          </AppText>
        </>
      ) : null}
      <ConfirmDialog
        visible={pendingExit !== null}
        title="Sair sem salvar?"
        message="As mudanças feitas neste exercício serão perdidas."
        confirmLabel="Sair"
        cancelLabel="Continuar editando"
        danger
        onConfirm={() => {
          const action = pendingExit;
          setPendingExit(null);
          if (action === 'archive' && exercise) {
            archive(exercise.id);
          } else {
            router.back();
          }
        }}
        onCancel={() => setPendingExit(null)}
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fields: { gap: spacing.md, marginTop: spacing.md },
    card: {
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    measure: { gap: 5 },
    hint: { marginTop: 14, lineHeight: 17 },
  });
