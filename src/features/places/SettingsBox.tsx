import { type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { MachineSetting, ShownSettings } from '@/domain/machineSettings';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

const NONE_HERE = 'nenhum ajuste neste local';
const NONE = 'nenhum ajuste anotado';

/** "8 ajustes", "1 ajuste"; with none, "nenhum ajuste neste local" for a place left empty, else "nenhum ajuste anotado" (mockup 211). */
export function settingsCountLabel(count: number, leftEmpty: boolean): string {
  if (count === 0) return leftEmpty ? NONE_HERE : NONE;
  return count === 1 ? '1 ajuste' : `${count} ajustes`;
}

/**
 * How many settings there are, never their values (mockup 211: "não precisa mostrar os ajustes na tela"); the
 * values are read in the settings sheet. `strong` writes a count in the text colour, semibold.
 */
export function SettingsCount({
  settings,
  leftEmpty = false,
  strong = false,
}: {
  settings: readonly MachineSetting[];
  /** The list is a place's, left empty on purpose (part 4). Absent: false. */
  leftEmpty?: boolean;
  strong?: boolean;
}): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const some = settings.length > 0;
  return (
    <AppText
      variant={strong ? 'body' : 'caption'}
      color={strong && some ? colors.text : colors.textMuted}
      style={strong ? some && styles.strong : styles.values}
    >
      {settingsCountLabel(settings.length, leftEmpty)}
    </AppText>
  );
}

function spokenSettings(shown: ShownSettings): string {
  if (shown.settings.length === 0) return shown.leftEmpty ? NONE_HERE : NONE;
  return shown.settings.map((setting) => `${setting.name} ${setting.value}`).join(', ');
}

type Props = {
  shown: ShownSettings;
  /**
   * The screen's place: false on the routine's own exercise screen, where the list is the default ("padrão");
   * true at a place, where a list still taken from the default says "do padrão".
   */
  atPlace: boolean;
  onPress: () => void;
};

/**
 * The machine settings on a routine's exercise screen (mockup 203): the section label with its tag, and a
 * recessed box with the settings icon, how many settings there are (mockup 211) and the pencil, pressed as a whole. What to
 * show is shownSettings's (part 4): the box only draws it.
 */
export function SettingsBox({ shown, atPlace, onPress }: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const tag = !atPlace ? 'padrão' : shown.fromDefault ? 'do padrão' : null;
  return (
    <View>
      <View style={styles.head}>
        <AppText variant="label" color={colors.textMuted} style={styles.label}>
          AJUSTES DO APARELHO
        </AppText>
        {tag !== null ? (
          <View style={[styles.tag, !atPlace && styles.tagDefault]}>
            <AppText variant="caption" color={atPlace ? colors.textSecondary : colors.accent}>
              {tag}
            </AppText>
          </View>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ajustes do aparelho: ${spokenSettings(shown)}`}
        onPress={onPress}
        style={({ pressed }) => [styles.box, pressed && styles.pressed]}
      >
        <Icon name="adjust" size={16} color={colors.textMuted} />
        <View style={styles.text}>
          <SettingsCount settings={shown.settings} leftEmpty={shown.leftEmpty} strong />
        </View>
        <Icon name="edit" size={16} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    values: { fontSize: 13, lineHeight: 18 },
    strong: { fontFamily: fontFamilies.semiBold },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    label: { fontSize: 12, lineHeight: 17, letterSpacing: 0.6 },
    tag: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 1,
      borderRadius: radius.sm,
      backgroundColor: colors.surface2,
    },
    tagDefault: { backgroundColor: colors.accentTile },
    box: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 48,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    pressed: { backgroundColor: colors.surface2 },
    text: { flex: 1 },
  });
