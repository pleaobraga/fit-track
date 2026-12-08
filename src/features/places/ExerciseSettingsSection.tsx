import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { MachineSetting } from '@/domain/machineSettings';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { CutText } from '@/ui/CutText';
import { Icon } from '@/ui/Icon';

import { MachineSettingsSheet } from './MachineSettingsSheet';
import { PlaceTile } from './PlacesScreen';
import { SettingsCount } from './SettingsBox';
import { useExerciseSettings } from './useExerciseSettings';
import { useMachineSettings } from './useMachineSettings';

const NONE_HERE = 'nenhum ajuste neste local';
const NONE = 'nenhum ajuste anotado';

/** The row whose sheet is open: the default (placeId null) or a place. */
type Open = { placeId: string | null; placeName: string | null };

function spoken(settings: readonly MachineSetting[], leftEmpty: boolean): string {
  if (settings.length === 0) return leftEmpty ? NONE_HERE : NONE;
  return settings.map((setting) => `${setting.name} ${setting.value}`).join(', ');
}

type RowProps = {
  name: string;
  /** The place of the row; `null` for the default. */
  placeId: string | null;
  settings: readonly MachineSetting[];
  leftEmpty: boolean;
  isDefault: boolean;
  divided: boolean;
  onPress: () => void;
};

function SettingsRow({
  name,
  placeId,
  settings,
  leftEmpty,
  isDefault,
  divided,
  onPress,
}: RowProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // Held, a cut place name is shown whole (mockup 223).
  const whole = useCutFullText({ kind: 'place', name });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${spoken(settings, leftEmpty)}`}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.row, divided && styles.divided, pressed && styles.pressed]}
    >
      {isDefault ? (
        <View style={styles.defaultTile}>
          <Icon name="adjust" size={16} color={colors.accent} />
        </View>
      ) : (
        <PlaceTile />
      )}
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <CutText
            testID={`settings-place-name-${placeId ?? 'default'}`}
            variant="body"
            style={styles.name}
            numberOfLines={1}
            boxStyle={styles.nameBox}
            onCutChange={whole.onCutChange}
          >
            {name}
          </CutText>
          {isDefault ? (
            <View style={styles.tag}>
              <AppText variant="caption" color={colors.accent}>
                base dos locais novos
              </AppText>
            </View>
          ) : null}
        </View>
        <SettingsCount settings={settings} leftEmpty={leftEmpty} />
      </View>
      <Icon name="chevron-right" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

/**
 * "Ajustes do aparelho, por local" (mockup 204 · 1): a card with the default, always ("nenhum ajuste anotado"
 * without one), and each place with a list of its own, a place left empty on purpose too. A row opens the
 * settings sheet (to read, with "Editar"); a save there is at once and is not a change of the form.
 */
export function ExerciseSettingsSection({
  exerciseId,
  exerciseName,
  screen,
}: {
  exerciseId: string;
  exerciseName: string;
  screen: string;
}): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { byPlace, reload } = useExerciseSettings(exerciseId, screen);
  const [open, setOpen] = useState<Open | null>(null);
  const settings = useMachineSettings(
    open === null ? null : exerciseId,
    open?.placeId ?? null,
    screen,
  );

  const save = (next: MachineSetting[]): boolean => {
    const done = settings.save(next);
    if (done) reload();
    return done;
  };

  return (
    <View style={styles.card}>
      <AppText variant="caption" color={colors.textMuted} style={styles.label}>
        Ajustes do aparelho, por local
      </AppText>
      <SettingsRow
        name="Padrão"
        placeId={null}
        settings={byPlace.defaults}
        leftEmpty={false}
        isDefault
        divided={false}
        onPress={() => setOpen({ placeId: null, placeName: null })}
      />
      {byPlace.places.map((place) => (
        <SettingsRow
          key={place.placeId}
          name={place.placeName}
          placeId={place.placeId}
          settings={place.settings}
          leftEmpty={place.settings.length === 0}
          isDefault={false}
          divided
          onPress={() => setOpen({ placeId: place.placeId, placeName: place.placeName })}
        />
      ))}
      <MachineSettingsSheet
        visible={open !== null}
        exerciseName={exerciseName}
        placeName={open?.placeName ?? null}
        shown={settings.shown}
        onSave={save}
        onClose={() => {
          setOpen(null);
          reload();
        }}
      />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.md,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.xs,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    label: { marginBottom: spacing.xs },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 64,
      paddingVertical: spacing.sm,
    },
    divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line1 },
    pressed: { opacity: 0.75 },
    defaultTile: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, gap: 2 },
    nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    nameBox: { flexShrink: 1 },
    name: { flexShrink: 1, fontFamily: fontFamilies.semiBold },
    tag: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 1,
      borderRadius: radius.sm,
      backgroundColor: colors.accentTile,
    },
  });
