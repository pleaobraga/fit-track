import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useDb } from '@/db/DbProvider';
import {
  archiveRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutineDraft,
  unarchiveRoutine,
} from '@/db/repositories/routines';
import { reportError } from '@/errors/reportError';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Menu } from '@/ui/Menu';
import { useToast } from '@/ui/toast/useToast';

import { EDITOR_SCREEN } from './editorScreen';
import { notifyRoutinesChanged } from './useRoutines';

type Props = {
  routineId: string;
  /** The routine was already used in workouts, so it can only be archived. */
  used: boolean;
  /** The draft has unsaved changes: duplicating or archiving then asks before leaving. */
  dirty: boolean;
};

type LeavingAction = 'duplicate' | 'archive';

/**
 * The three-dots menu of a routine that already exists: history, duplicate, archive and, for a
 * routine never used, delete. The actions work on the saved routine, not on the draft, so
 * duplicating or archiving with unsaved changes first asks the same question as leaving does.
 */
export function RoutineMenu({ routineId, used, dirty }: Props) {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<LeavingAction | null>(null);

  const savedName = () => getRoutineDraft(db, routineId)?.draft.name ?? '';

  const duplicate = () => {
    let copyName: string;
    try {
      const copy = duplicateRoutine(db, routineId);
      copyName = getRoutineDraft(db, copy.id)?.draft.name ?? '';
      notifyRoutinesChanged();
    } catch (error) {
      reportError(error, { screen: EDITOR_SCREEN, action: 'duplicar ficha' });
      return;
    }
    router.back();
    toast.show({ message: `${copyName} criada` });
  };

  const archive = () => {
    let name: string;
    try {
      name = savedName();
      archiveRoutine(db, routineId);
      notifyRoutinesChanged();
    } catch (error) {
      reportError(error, { screen: EDITOR_SCREEN, action: 'arquivar ficha' });
      return;
    }
    router.back();
    toast.show({
      message: `${name} arquivada`,
      action: { label: 'Desfazer', onPress: undoArchive },
    });
  };

  const undoArchive = () => {
    try {
      unarchiveRoutine(db, routineId);
      notifyRoutinesChanged();
    } catch (error) {
      reportError(error, { screen: EDITOR_SCREEN, action: 'desfazer arquivamento' });
    }
  };

  const leaveWith = (action: LeavingAction, run: () => void) => {
    if (dirty) {
      setConfirming(action);
    } else {
      run();
    }
  };

  const askToDelete = () => {
    try {
      setDeleting(savedName());
    } catch (error) {
      reportError(error, { screen: EDITOR_SCREEN, action: 'excluir ficha' });
    }
  };

  const remove = (name: string) => {
    setDeleting(null);
    try {
      deleteRoutine(db, routineId);
      notifyRoutinesChanged();
    } catch (error) {
      reportError(error, { screen: EDITOR_SCREEN, action: 'excluir ficha' });
      return;
    }
    router.back();
    toast.show({ message: `${name} excluída` });
  };

  return (
    <>
      <Menu
        items={[
          {
            label: 'Histórico de alterações',
            icon: 'history',
            onPress: () => router.push(`/routines/${routineId}/history`),
          },
          {
            label: 'Duplicar ficha',
            icon: 'copy',
            onPress: () => leaveWith('duplicate', duplicate),
          },
          {
            label: 'Arquivar ficha',
            icon: 'archive',
            onPress: () => leaveWith('archive', archive),
            separated: true,
          },
          ...(used
            ? []
            : [
                {
                  label: 'Excluir ficha',
                  icon: 'trash' as const,
                  onPress: askToDelete,
                  danger: true,
                },
              ]),
        ]}
      />
      <ConfirmDialog
        visible={confirming !== null}
        title="Sair sem salvar?"
        message="As mudanças feitas nesta ficha serão perdidas."
        confirmLabel="Sair"
        cancelLabel="Continuar editando"
        danger
        onConfirm={() => {
          const action = confirming;
          setConfirming(null);
          if (action === 'duplicate') duplicate();
          if (action === 'archive') archive();
        }}
        onCancel={() => setConfirming(null)}
      />
      <ConfirmDialog
        visible={deleting !== null}
        title={`Excluir a ficha ${deleting ?? ''}?`}
        message="Isso não pode ser desfeito."
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        danger
        onConfirm={() => remove(deleting ?? '')}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
