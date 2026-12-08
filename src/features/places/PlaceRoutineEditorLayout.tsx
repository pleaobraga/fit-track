import { Stack, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import { useColors } from '@/theme/ThemeProvider';

import { PlaceRoutineEditorProvider } from './PlaceRoutineEditorContext';
import { placeRoutineParams } from './PlaceRoutineTitle';

/**
 * The layout of `/place-routine/<placeId>/<routineId>/<variation>`: keeps the list being changed at the
 * place while the user moves between it and the screen of one of its exercises.
 */
export default function PlaceRoutineEditorLayout(): ReactElement {
  const colors = useColors();
  const { placeId, routineId, variationIndex } = placeRoutineParams(useLocalSearchParams());
  return (
    <PlaceRoutineEditorProvider
      routineId={routineId}
      placeId={placeId}
      variationIndex={variationIndex}
    >
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </PlaceRoutineEditorProvider>
  );
}
