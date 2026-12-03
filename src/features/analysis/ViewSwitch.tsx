import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import type { ColorPalette } from '@/theme/tokens';
import { Icon, type IconName } from '@/ui/Icon';

export type EvolutionView = 'charts' | 'numbers';

type Props = { value: EvolutionView; onChange: (view: EvolutionView) => void };

const CELL = 38;

const VIEWS: { value: EvolutionView; icon: IconName; label: string }[] = [
  { value: 'charts', icon: 'chart-line', label: 'Gráficos' },
  { value: 'numbers', icon: 'list', label: 'Números' },
];

/**
 * 38 dp of cell is the drawing's; the touch area is 48 dp high and reaches past the outer edge,
 * and stops 1 dp into the gap between the cells so the two never take each other's touches.
 */
const HIT_SLOPS = [
  { top: 5, bottom: 5, left: 5, right: 1 },
  { top: 5, bottom: 5, left: 1, right: 5 },
] as const;

/** The two-icon switch beside the export button: the charts or the numbers of an exercise (mockup 32). */
export function ViewSwitch({ value, onChange }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View accessibilityRole="radiogroup" style={styles.container}>
      {VIEWS.map((view, index) => {
        const selected = view.value === value;
        return (
          <Pressable
            key={view.value}
            accessibilityRole="radio"
            accessibilityLabel={view.label}
            accessibilityState={{ checked: selected }}
            hitSlop={HIT_SLOPS[index]}
            onPress={() => onChange(view.value)}
            style={[styles.cell, selected && styles.selected]}
          >
            <Icon name={view.icon} size={18} color={selected ? colors.text : colors.textMuted} />
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      gap: 2,
      borderRadius: 13,
      backgroundColor: colors.surface1,
    },
    cell: {
      width: CELL,
      height: CELL,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selected: { backgroundColor: colors.surface3 },
  });
