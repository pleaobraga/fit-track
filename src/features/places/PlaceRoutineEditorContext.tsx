import { createContext, useContext, type ReactElement, type ReactNode } from 'react';

import { usePlaceRoutineEditor, type PlaceRoutineEditor } from './usePlaceRoutineEditor';

const PlaceRoutineEditorContext = createContext<PlaceRoutineEditor | null>(null);

type Props = {
  routineId: string;
  placeId: string;
  variationIndex: number;
  children: ReactNode;
};

/** Holds the list of a routine's variation at a place, so its list and its exercises share one draft. */
export function PlaceRoutineEditorProvider({
  routineId,
  placeId,
  variationIndex,
  children,
}: Props): ReactElement {
  const editor = usePlaceRoutineEditor(routineId, placeId, variationIndex);
  return (
    <PlaceRoutineEditorContext.Provider value={editor}>
      {children}
    </PlaceRoutineEditorContext.Provider>
  );
}

/** The list being changed at a place. Throws outside a `PlaceRoutineEditorProvider`. */
export function usePlaceRoutineEditorContext(): PlaceRoutineEditor {
  const editor = useContext(PlaceRoutineEditorContext);
  if (editor === null) {
    throw new Error(
      'usePlaceRoutineEditorContext must be used inside a PlaceRoutineEditorProvider',
    );
  }
  return editor;
}
