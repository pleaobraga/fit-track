import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

export function zoneColors(colors: ColorPalette): string[] {
  return [colors.zone1, colors.zone2, colors.zone3, colors.zone4, colors.zone5];
}

/**
 * The time in each heart-rate zone (mockup 261 Tela 2): one strip, each zone as wide as its
 * minutes, and below it "Z1 6′" … "Z5 4′".
 */
export function ZoneBars({ minutes, height = 12 }: { minutes: number[]; height?: number }) {
  const colors = useColors();
  const palette = zoneColors(colors);
  return (
    <View>
      <View style={[styles.strip, { height }]} testID="zone-strip">
        {minutes.map((value, index) =>
          value > 0 ? (
            <View
              key={index}
              testID={`zone-${index + 1}`}
              style={{ flex: value, backgroundColor: palette[index] }}
            />
          ) : null,
        )}
      </View>
      <View style={styles.legend}>
        {minutes.map((value, index) => (
          <View key={index} style={styles.item}>
            <View style={[styles.swatch, { backgroundColor: palette[index] }]} />
            <AppText variant="caption" color={colors.textSecondary} style={styles.name}>
              {`Z${index + 1} `}
              <AppText variant="caption" style={[styles.value, { color: colors.text }]}>
                {`${value}′`}
              </AppText>
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: 2, borderRadius: 5, overflow: 'hidden' },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  name: { fontSize: 11.5, lineHeight: 15 },
  value: { fontFamily: fontFamilies.semiBold, fontSize: 11.5, lineHeight: 15 },
});
