import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { describeUsage, type Usage } from './usedIn';

type Props = { usages: Usage[] };

/** "Usado em Ficha A (variações A1 e A2)", one line per routine that has the exercise. */
export function UsedInNote({ usages }: Props) {
  if (usages.length === 0) return null;
  return (
    <View style={styles.note}>
      {usages.map((usage) => {
        const { routineName, detail } = describeUsage(usage);
        return (
          <AppText
            key={`${routineName}:${usage.variationLabels.join()}`}
            variant="label"
            color={colors.textSecondary}
            style={styles.line}
          >
            {'Usado em '}
            <Text style={styles.routine}>{routineName}</Text>
            {detail}
          </AppText>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface1,
  },
  line: { lineHeight: 20 },
  routine: { fontFamily: fontFamilies.semiBold, color: colors.text },
});
