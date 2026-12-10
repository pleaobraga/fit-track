import { StyleSheet, View } from 'react-native';

import { scoreLevel, type NightBar } from '@/domain/garmin/sleep';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

const MAX_HEIGHT = 46;
/** The hours of the tallest bar. */
const MAX_HOURS = 9;

export function scoreColor(score: number | null, colors: ColorPalette): string {
  if (score === null) return colors.textFaint;
  return { good: colors.warmup, fair: colors.caution, poor: colors.danger }[scoreLevel(score)];
}

/**
 * The seven small bars of the last nights (mockup 260 Tela 2): height by the hours, the score
 * above in its colour, a dumbbell under the days with a workout, the weekday below.
 */
export function NightBars({ bars }: { bars: NightBar[] }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      {bars.map((bar) => {
        const color = scoreColor(bar.score, colors);
        return (
          <View key={bar.date} style={styles.column} testID={`night-${bar.date}`}>
            <AppText variant="caption" color={color} style={styles.score}>
              {bar.score === null ? ' ' : String(bar.score)}
            </AppText>
            {bar.hours === null ? null : (
              <View
                testID={`night-bar-${bar.date}`}
                style={[
                  styles.bar,
                  {
                    height: Math.max(4, (Math.min(bar.hours, MAX_HOURS) / MAX_HOURS) * MAX_HEIGHT),
                    backgroundColor: color,
                    opacity: bar.isToday ? 1 : 0.75,
                  },
                ]}
              />
            )}
            <View style={styles.trained}>
              {bar.trained ? (
                <Icon
                  name="dumbbell"
                  size={12}
                  color={colors.textMuted}
                  testID={`trained-${bar.date}`}
                />
              ) : null}
            </View>
            <AppText
              variant="caption"
              color={bar.isToday ? colors.text : colors.textMuted}
              style={styles.weekday}
            >
              {bar.weekday}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 },
  column: { flex: 1, alignItems: 'center', gap: 4 },
  score: { fontFamily: fontFamilies.semiBold, fontSize: 11, lineHeight: 14 },
  bar: { width: 20, borderRadius: 6 },
  trained: { height: 12 },
  weekday: { fontFamily: fontFamilies.medium, fontSize: 11.5, lineHeight: 15 },
});
