import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { createPlace, listPlaces, type PlaceListItem } from '@/db/repositories/places';
import { workoutCountLine } from '@/domain/places';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { CutText } from '@/ui/CutText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';

import { NewPlaceSheet } from './NewPlaceSheet';

const SCREEN = 'Locais';

/** The pin tile of a place, as in the place field of "Conferir o treino" (mockup 201). */
export function PlaceTile(): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.tile}>
      <Icon name="map-pin" size={16} color={colors.warmup} />
    </View>
  );
}

/**
 * "Locais" (mockup 201 · 3): every place with its workouts in one card, and the dashed "Novo local".
 * Read again whenever the screen regains focus.
 */
export default function PlacesScreen(): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const db = useDb();
  const attempt = useAttempt(SCREEN);
  const [places, setPlaces] = useState<PlaceListItem[]>([]);
  const [creating, setCreating] = useState(false);

  const read = useCallback(() => {
    try {
      setPlaces(listPlaces(db));
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'ler os locais' });
    }
  }, [db]);
  useFocusEffect(read);

  const save = (name: string) => {
    if (attempt('criar local', () => createPlace(db, name))) setCreating(false);
    read();
  };

  return (
    <Screen>
      <TopBar title="Locais" onBack={() => router.back()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        testID="place-list"
      >
        {places.length === 0 ? (
          <AppText variant="body" color={colors.textMuted} style={styles.empty}>
            Nenhum local ainda.
          </AppText>
        ) : (
          <View style={styles.card}>
            {places.map((place, index) => (
              <PlaceRow
                key={place.id}
                place={place}
                divided={index > 0}
                onPress={() => router.push(`/places/${place.id}`)}
              />
            ))}
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
        >
          <Icon name="plus" size={17} color={colors.accent} />
          <AppText variant="label" color={colors.accent}>
            Novo local
          </AppText>
        </Pressable>
      </ScrollView>
      <NewPlaceSheet
        visible={creating}
        takenNames={places.map((place) => place.name)}
        onSave={save}
        onClose={() => setCreating(false)}
      />
    </Screen>
  );
}

/** A place of the list; held, a cut name is shown whole (mockup 223). */
function PlaceRow({
  place,
  divided,
  onPress,
}: {
  place: PlaceListItem;
  divided: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({ kind: 'place', name: place.name });
  const line = workoutCountLine(place.workoutCount, place.lastWorkoutDate);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${line}`}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.row, divided && styles.divided, pressed && styles.pressed]}
    >
      <PlaceTile />
      <View style={styles.text}>
        <CutText
          testID={`places-name-${place.id}`}
          variant="body"
          numberOfLines={1}
          style={styles.name}
          onCutChange={whole.onCutChange}
        >
          {place.name}
        </CutText>
        <AppText variant="caption" color={colors.textMuted}>
          {line}
        </AppText>
      </View>
      <Icon name="chevron-right" size={17} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    content: { paddingTop: spacing.md, paddingBottom: spacing.xl },
    empty: { paddingVertical: spacing.lg },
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
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.warmupTile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1 },
    name: { fontFamily: fontFamilies.semiBold },
    add: {
      minHeight: 48,
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
    },
    addPressed: { opacity: 0.8 },
  });
