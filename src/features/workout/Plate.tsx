import { StyleSheet, View } from 'react-native';

import type { SetKind } from '@/domain/workouts/types';
import { useColors } from '@/theme/ThemeProvider';
import { Icon } from '@/ui/Icon';

export type PlateSize = 'large' | 'small' | 'mini';
export type PlateState = 'done' | 'pending' | 'add';

type Dimensions = {
  width: number;
  height: number;
  /** Width of each of the two weights; the handle is what is left between them. */
  weight: number;
  /** Thickness of the handle. */
  handle: number;
};

// Sizes of the lying-down dumbbell, from mockup 18 option B (and the mini one of mockup 01).
const WORK: Record<PlateSize, Dimensions> = {
  large: { width: 50, height: 34, weight: 13, handle: 4 },
  small: { width: 34, height: 22, weight: 9, handle: 3 },
  mini: { width: 16, height: 8, weight: 5, handle: 2 },
};
const WARMUP: Record<PlateSize, Dimensions> = {
  large: { width: 36, height: 22, weight: 9, handle: 4 },
  small: { width: 24, height: 14, weight: 6, handle: 3 },
  mini: { width: 12, height: 6, weight: 4, handle: 2 },
};
// The dashed dumbbell that offers one more set; it has no mini version.
const ADD: Record<PlateSize, Dimensions> = {
  large: { width: 32, height: 22, weight: 9, handle: 0 },
  small: { width: 26, height: 16, weight: 7, handle: 0 },
  mini: { width: 26, height: 16, weight: 7, handle: 0 },
};

const HALO_SPREAD: Record<PlateSize, number> = { large: 4, small: 3, mini: 0 };
const HALO_OPACITY: Record<SetKind, number> = { work: 0.18, warmup: 0.24 };
// A warm-up that is still to do keeps a dimmed blue outline at the small sizes (mockup 18).
const DIMMED_WARMUP_OPACITY = 0.65;
/** A held plate is drawn a little bigger than the others. */
const HELD_SCALE = 1.12;

type Props = {
  kind: SetKind;
  state: PlateState;
  /** The set of the moment: outlined in its colour with a halo around it. */
  current: boolean;
  size: PlateSize;
  /** The plate being held to remove its set: drawn at 1.12 of its size. */
  held?: boolean;
  testID?: string;
};

/** One set drawn as a lying-down dumbbell: two weights joined by a thin handle. */
export function Plate({ kind, state, current, size, held = false, testID }: Props) {
  const colors = useColors();
  const kindColor = kind === 'warmup' ? colors.warmup : colors.accent;
  const isAdd = state === 'add';
  const { width, height, weight, handle } = (isAdd ? ADD : kind === 'warmup' ? WARMUP : WORK)[size];
  const filled = state === 'done';
  const outlined = !filled;
  const dimmed = state === 'pending' && !current && kind === 'warmup' && size !== 'large';
  const color = isAdd
    ? colors.textMuted
    : outlined && !current && !dimmed
      ? colors.line3
      : kindColor;
  const borderWidth = isAdd ? 1.5 : size === 'mini' ? 1.5 : 2;
  const radius = size === 'mini' ? 2 : 3;
  const spread = HALO_SPREAD[size];

  const weightBox = (side: 'left' | 'right') => (
    <View style={[styles.weightSlot, { width: weight, [side]: 0 }]}>
      {current && !isAdd && spread > 0 ? (
        <View
          style={[
            styles.halo,
            {
              top: -spread,
              bottom: -spread,
              left: -spread,
              right: -spread,
              borderRadius: radius + spread,
              backgroundColor: kindColor,
              opacity: HALO_OPACITY[kind],
            },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.weight,
          { borderRadius: radius },
          filled
            ? { backgroundColor: color }
            : {
                backgroundColor: colors.background,
                borderColor: color,
                borderWidth,
                borderStyle: isAdd ? 'dashed' : 'solid',
              },
        ]}
      />
    </View>
  );

  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[
        { width, height },
        dimmed && { opacity: DIMMED_WARMUP_OPACITY },
        held && { transform: [{ scale: HELD_SCALE }] },
      ]}
    >
      {handle > 0 ? (
        <View
          style={{
            position: 'absolute',
            left: weight,
            right: weight,
            top: (height - handle) / 2,
            height: handle,
            backgroundColor: color,
          }}
        />
      ) : null}
      {weightBox('left')}
      {weightBox('right')}
      {isAdd ? (
        <View style={styles.plus}>
          <Icon name="plus" size={size === 'large' ? 14 : 12} color={colors.textSecondary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  weightSlot: { position: 'absolute', top: 0, bottom: 0 },
  weight: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  halo: { position: 'absolute' },
  plus: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
