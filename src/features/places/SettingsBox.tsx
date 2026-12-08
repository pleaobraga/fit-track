import { Fragment, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { MachineSetting, ShownSettings } from '@/domain/machineSettings';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

const NONE_HERE = 'nenhum ajuste neste local';
const NONE = 'nenhum ajuste anotado';

/**
 * "Altura do banco 4 · Encosto 2 · Pegada neutra", each value in the text colour. With none: "nenhum ajuste
 * neste local" for a place left empty on purpose, else "nenhum ajuste anotado".
 */
export function SettingsValues({
  settings,
  leftEmpty = false,
}: {
  settings: readonly MachineSetting[];
  /** The list is a place's, left empty on purpose (part 4). Absent: false. */
  leftEmpty?: boolean;
}): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (settings.length === 0) {
    return (
      <AppText variant="caption" color={colors.textMuted} style={styles.values}>
        {leftEmpty ? NONE_HERE : NONE}
      </AppText>
    );
  }
  return (
    <AppText variant="caption" color={colors.textMuted} style={styles.values}>
      {settings.map((setting, index) => (
        <Fragment key={index}>
          {index > 0 ? ' · ' : ''}
          {`${setting.name} `}
          <AppText variant="caption" color={colors.text} style={styles.value}>
            {setting.value}
          </AppText>
        </Fragment>
      ))}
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
 * recessed box with the settings icon, what the sheet shows and the pencil, pressed as a whole. What to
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
          <SettingsValues settings={shown.settings} leftEmpty={shown.leftEmpty} />
        </View>
        <Icon name="edit" size={16} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    values: { fontSize: 13, lineHeight: 18 },
    value: { fontSize: 13, lineHeight: 18, fontFamily: fontFamilies.semiBold },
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
