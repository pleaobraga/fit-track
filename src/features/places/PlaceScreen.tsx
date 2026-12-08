import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { listPlaceRoutines, type PlaceRoutineItem } from '@/db/repositories/placeRoutines';
import {
  deletePlace,
  getPlace,
  listPlaces,
  renamePlace,
  type PlaceListItem,
} from '@/db/repositories/places';
import { workoutCountLine } from '@/domain/places';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { notifyWorkoutsChanged } from '@/features/workout/useWorkout';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { CutText } from '@/ui/CutText';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';
import { useToast } from '@/ui/toast/useToast';

import { NewPlaceSheet } from './NewPlaceSheet';

const SCREEN = 'Local';
const DELETE_TAIL = 'Os ajustes dos aparelhos e as fichas deste local são apagados.';

/** What deleting the place does to its workouts and to the rest, said before it is done. */
export function deletePlaceMessage(workoutCount: number): string {
  if (workoutCount === 0) return DELETE_TAIL;
  if (workoutCount === 1) return `O treino feito aqui fica sem local. ${DELETE_TAIL}`;
  return `Os ${workoutCount} treinos feitos aqui ficam sem local. ${DELETE_TAIL}`;
}

type Loaded = { place: PlaceListItem; routines: PlaceRoutineItem[]; otherNames: string[] };

/**
 * "Local" (mockup 201 · 4): the place's name and workouts, every active routine in the order of the
 * Fichas tab (only the ones done there say their last workout there), and the pencil that renames or
 * deletes it (201 · 5 and 6).
 */
export default function PlaceScreen(): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const db = useDb();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  // A place that is gone sends the screen back; kept apart so the read does not change with the router.
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (missing) router.back();
  }, [missing, router]);

  const read = useCallback(() => {
    try {
      const place = getPlace(db, id);
      if (place === null) throw new Error(`Place not found: ${id}`);
      setLoaded({
        place,
        routines: listPlaceRoutines(db, id),
        otherNames: listPlaces(db)
          .filter((other) => other.id !== id)
          .map((other) => other.name),
      });
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'abrir local' });
      setMissing(true);
    }
  }, [db, id]);
  useFocusEffect(read);

  if (loaded === null) return <Screen>{null}</Screen>;
  const { place, routines, otherNames } = loaded;

  const rename = (name: string) => {
    if (attempt('trocar o nome do local', () => renamePlace(db, id, name))) {
      setEditing(false);
      notifyWorkoutsChanged();
      toast.show({ message: 'Local salvo' });
      read();
    }
  };

  const remove = () => {
    setAsking(false);
    if (attempt('apagar local', () => deletePlace(db, id))) {
      notifyWorkoutsChanged();
      router.back();
      toast.show({ message: 'Local apagado' });
    }
  };

  return (
    <Screen>
      <TopBar
        title="Local"
        onBack={() => router.back()}
        right={
          <IconButton
            icon="edit"
            accessibilityLabel="Editar local"
            onPress={() => setEditing(true)}
          />
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <TapText
          testID="place-name"
          fullText={{ kind: 'place', name: place.name }}
          variant="title"
          numberOfLines={2}
        >
          {place.name}
        </TapText>
        <AppText variant="caption" color={colors.textMuted}>
          {workoutCountLine(place.workoutCount, place.lastWorkoutDate)}
        </AppText>
        <AppText variant="label" color={colors.textMuted} style={styles.section}>
          FICHAS
        </AppText>
        {routines.length === 0 ? (
          <AppText variant="body" color={colors.textMuted}>
            Você ainda não tem fichas.
          </AppText>
        ) : (
          <View style={styles.card}>
            {routines.map((routine, index) => (
              <PlaceRoutineRow
                key={routine.routineId}
                routine={routine}
                divided={index > 0}
                onPress={() => router.push(`/places/${id}/routine/${routine.routineId}`)}
              />
            ))}
          </View>
        )}
      </ScrollView>
      <NewPlaceSheet
        visible={editing}
        title="Local"
        message={null}
        initialName={place.name}
        takenNames={otherNames}
        onSave={rename}
        onClose={() => setEditing(false)}
        onDelete={() => {
          setEditing(false);
          setAsking(true);
        }}
      />
      <ConfirmDialog
        visible={asking}
        title={`Apagar ${place.name}?`}
        message={deletePlaceMessage(place.workoutCount)}
        confirmLabel="Apagar"
        cancelLabel="Cancelar"
        danger
        onConfirm={remove}
        onCancel={() => setAsking(false)}
      />
    </Screen>
  );
}

/** A routine of the place; held, a cut name is shown whole (mockup 223). */
function PlaceRoutineRow({
  routine,
  divided,
  onPress,
}: {
  routine: PlaceRoutineItem;
  divided: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({
    kind: 'routine',
    parts: { name: routine.routineName, variation: null },
  });
  const line =
    routine.workoutCount > 0
      ? workoutCountLine(routine.workoutCount, routine.lastWorkoutDate)
      : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={line === null ? routine.routineName : `${routine.routineName}, ${line}`}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.row, divided && styles.divided, pressed && styles.pressed]}
    >
      <View style={styles.tile}>
        <Icon name="routines" size={18} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <CutText
          testID={`place-routine-name-${routine.routineId}`}
          variant="number"
          numberOfLines={2}
          onCutChange={whole.onCutChange}
        >
          {routine.routineName}
        </CutText>
        {line !== null ? (
          <AppText variant="caption" color={colors.textMuted}>
            {line}
          </AppText>
        ) : null}
      </View>
      <Icon name="chevron-right" size={17} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    content: { paddingTop: spacing.md, paddingBottom: spacing.xl },
    section: {
      marginTop: spacing.xl,
      marginBottom: spacing.sm,
      fontSize: 12,
      lineHeight: 17,
      letterSpacing: 0.6,
    },
    card: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 64,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
    },
    divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line1 },
    pressed: { backgroundColor: colors.surface2 },
    tile: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1 },
  });
