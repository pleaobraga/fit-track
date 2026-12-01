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
import { useAttempt } from '@/errors/useAttempt';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Menu } from '@/ui/Menu';
import { useToast } from '@/ui/toast/useToast';

import { describeReactivation } from './archivedText';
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
  const attempt = useAttempt(EDITOR_SCREEN);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<LeavingAction | null>(null);

  const savedName = () => getRoutineDraft(db, routineId)?.draft.name ?? '';

  const duplicate = () => {
    let copyName = '';
    const done = attempt('duplicar ficha', () => {
      copyName = duplicateRoutine(db, routineId).name;
    });
    if (!done) return;
    // Outside the `attempt`: the copy exists now, so a failing listener is not a failed write.
    notifyRoutinesChanged();
    router.back();
    toast.show({ message: `${copyName} criada` });
  };

  const archive = () => {
    let name = '';
    const done = attempt('arquivar ficha', () => {
      name = savedName();
      archiveRoutine(db, routineId);
    });
    if (!done) return;
    notifyRoutinesChanged();
    router.back();
    toast.show({
      message: `${name} arquivada`,
      action: { label: 'Desfazer', onPress: () => undoArchive(name) },
    });
  };

  const undoArchive = (name: string) => {
    if (!attempt('desfazer arquivamento', () => unarchiveRoutine(db, routineId))) return;
    notifyRoutinesChanged();
    toast.show({ message: describeReactivation(name) });
  };

  const leaveWith = (action: LeavingAction, run: () => void) => {
    if (dirty) {
      setConfirming(action);
    } else {
      run();
    }
  };

  const askToDelete = () => {
    attempt('excluir ficha', () => setDeleting(savedName()));
  };

  const remove = (name: string) => {
    setDeleting(null);
    if (!attempt('excluir ficha', () => deleteRoutine(db, routineId))) return;
    notifyRoutinesChanged();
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
