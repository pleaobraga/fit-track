import { StyleSheet, View } from 'react-native';

import { useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = { groups: string[] };

/** The muscle groups of a routine, as small tags that wrap onto more lines when needed. */
export function RoutineGroups({ groups }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      {groups.map((group) => (
        <View key={group} style={styles.tag}>
          <AppText variant="caption" style={styles.text}>
            {group}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
    // Mockup: 4 / 9 padding, 9 radius, 12 pt text in the main text colour (no token for 9).
    tag: {
      paddingHorizontal: 9,
      paddingVertical: spacing.xs,
      borderRadius: 9,
      backgroundColor: colors.surface2,
    },
    text: { color: colors.text },
  });
