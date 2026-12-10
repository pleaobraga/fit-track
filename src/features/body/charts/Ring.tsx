import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

const SIZE = 92;
const STROKE = 9;

/** The ring of what is left of the recovery (mockup 259 Tela 3): `fraction` of it in `color`. */
export function Ring({
  fraction,
  color,
  value,
  caption,
}: {
  fraction: number;
  color: string;
  value: string;
  caption: string;
}) {
  const colors = useColors();
  const radius = SIZE / 2 - STROKE / 2 - 2.5;
  const circumference = 2 * Math.PI * radius;
  const part = Math.max(0, Math.min(1, fraction));
  return (
    <View style={styles.box} testID="recovery-ring">
      <Svg width={SIZE} height={SIZE} style={styles.turned}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={radius}
          fill="none"
          stroke={colors.surface0}
          strokeWidth={STROKE}
        />
        {part > 0 ? (
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${(circumference * part).toFixed(1)} ${circumference.toFixed(1)}`}
          />
        ) : null}
      </Svg>
      <View style={styles.middle}>
        <AppText variant="number" style={[styles.value, { color: colors.text }]}>
          {value}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.caption}>
          {caption}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
  turned: { transform: [{ rotate: '-90deg' }] },
  middle: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontFamily: fontFamilies.condensedSemiBold, fontSize: 26, lineHeight: 28 },
  caption: { fontSize: 11, lineHeight: 14 },
});
