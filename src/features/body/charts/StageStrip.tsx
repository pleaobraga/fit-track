import { StyleSheet, View } from 'react-native';

import { stageShares, type Stage } from '@/domain/garmin/sleep';
import { useColors } from '@/theme/ThemeProvider';
import type { ColorPalette } from '@/theme/tokens';

export function stageColor(stage: Stage, colors: ColorPalette): string {
  return {
    deep: colors.sleepDeep,
    light: colors.sleepLight,
    rem: colors.sleepRem,
    awake: colors.sleepAwake,
  }[stage];
}

/**
 * The night's four stage totals side by side, in proportion (mockup 260 Tela 2). Garmin sends
 * the totals, not their order through the night.
 */
export function StageStrip({ stages }: { stages: { stage: Stage; seconds: number }[] }) {
  const colors = useColors();
  const shares = stageShares(stages);
  return (
    <View style={styles.strip} testID="stage-strip">
      {stages.map((part, index) =>
        (shares[index] ?? 0) > 0 ? (
          <View
            key={part.stage}
            testID={`stage-${part.stage}`}
            style={{ flex: shares[index], backgroundColor: stageColor(part.stage, colors) }}
          />
        ) : null,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', height: 14, borderRadius: 5, overflow: 'hidden', marginTop: 10 },
});
