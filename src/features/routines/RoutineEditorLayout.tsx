import { Stack, useLocalSearchParams } from 'expo-router';

import { colors } from '@/theme/tokens';

import { RoutineEditorProvider } from './RoutineEditorContext';

/**
 * The layout of `/routines/<id>`: keeps the routine's draft while the user moves between the
 * editor and the screens above it, such as the planned sets of an exercise.
 */
export default function RoutineEditorLayout() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  return (
    <RoutineEditorProvider id={id ?? 'new'}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </RoutineEditorProvider>
  );
}
