import { createContext, useContext, type ReactNode } from 'react';

import { useRoutineEditor, type RoutineEditor } from './useRoutineEditor';

const RoutineEditorContext = createContext<RoutineEditor | null>(null);

type Props = {
  /** The routine's id, or `'new'` for a routine not created yet. */
  id: string;
  children: ReactNode;
};

/** Holds the routine being edited, so the editor and the planned sets share one draft. */
export function RoutineEditorProvider({ id, children }: Props) {
  const editor = useRoutineEditor(id);
  return <RoutineEditorContext.Provider value={editor}>{children}</RoutineEditorContext.Provider>;
}

/** The routine being edited. Throws when used outside a `RoutineEditorProvider`. */
export function useRoutineEditorContext(): RoutineEditor {
  const editor = useContext(RoutineEditorContext);
  if (editor === null) {
    throw new Error('useRoutineEditorContext must be used inside a RoutineEditorProvider');
  }
  return editor;
}
