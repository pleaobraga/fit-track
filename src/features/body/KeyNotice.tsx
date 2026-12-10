import { Pressable, StyleSheet, View } from 'react-native';

import { keyNoticeText, type KeyNotice as Notice } from '@/domain/garmin/text';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

/** "A chave vence em 3 dias.": the notice's sentence, capitalised with a full stop. */
function sentence(refused: boolean, notice: Notice | null): string | null {
  if (refused) return 'A Garmin não aceitou a chave.';
  if (notice === null) return null;
  const text = keyNoticeText(notice);
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/**
 * The notice about the key at the top of the Saúde tab (mockup 271 · opção 1): red when the key
 * was refused, yellow in its last week and once its date is past. A tap opens the change of key.
 */
export function KeyNotice({
  refused,
  notice,
  onPress,
}: {
  refused: boolean;
  notice: Notice | null;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const text = sentence(refused, notice);
  if (text === null) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text} Trocar a chave`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      testID="key-notice"
    >
      <View style={styles.icon}>
        <Icon
          name={refused ? 'circle-x' : 'alert'}
          size={15}
          color={refused ? colors.danger : colors.caution}
        />
      </View>
      <View style={styles.text}>
        <AppText variant="caption" color={colors.textSecondary} style={styles.sentence}>
          {text}
        </AppText>
        <View style={styles.action}>
          <AppText variant="caption" color={colors.accent} style={styles.actionText}>
            Trocar a chave
          </AppText>
          <Icon name="chevron-right" size={14} color={colors.accent} />
        </View>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingVertical: 10,
      paddingHorizontal: 12,
      marginTop: spacing.xs,
    },
    pressed: { backgroundColor: colors.surface2 },
    icon: { marginTop: 1 },
    text: { flex: 1 },
    sentence: { fontSize: 13.5, lineHeight: 17 },
    action: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 1 },
    actionText: { fontFamily: fontFamilies.semiBold, fontSize: 13.5, lineHeight: 17 },
  });
