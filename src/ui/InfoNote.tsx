import { StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = { children: string; testID?: string };

/** A muted note in a recessed box with an info icon (mockups 171 and 176). */
export function InfoNote({ children, testID }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID={testID} style={styles.note}>
      <View style={styles.icon}>
        <Icon name="info" size={16} color={colors.textMuted} />
      </View>
      <AppText variant="caption" color={colors.textMuted} style={styles.text}>
        {children}
      </AppText>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    note: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 9,
      paddingVertical: 10,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    icon: { paddingTop: 1 },
    text: { flex: 1 },
  });
