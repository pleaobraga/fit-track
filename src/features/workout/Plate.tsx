import { StyleSheet, View } from 'react-native';

import type { SetKind } from '@/domain/workouts/types';
import { useColors } from '@/theme/ThemeProvider';
import { Icon } from '@/ui/Icon';

export type PlateSize = 'large' | 'small' | 'mini';
export type PlateState = 'done' | 'pending' | 'add';

type Dimensions = {
  width: number;
  height: number;
  outerWidth: number;
  outerHeight: number;
  innerWidth: number;
  innerHeight: number;
  /** Gap between the outer and inner plate on each side. */
  plateGap: number;
  /** Thickness of the center bar. */
  handle: number;
  borderWidth: number;
  outerRadius: number;
  innerRadius: number;
};

// Lying-down 2-plate-per-side dumbbell matching MiniPlates (mockups 77/82), scaled for large/small/mini.
const WORK: Record<PlateSize, Dimensions> = {
  large: {
    width: 50,
    height: 34,
    outerWidth: 6.5,
    outerHeight: 21,
    innerWidth: 8,
    innerHeight: 32,
    plateGap: 1.5,
    handle: 4.5,
    borderWidth: 2,
    outerRadius: 2.5,
    innerRadius: 3,
  },
  small: {
    width: 34,
    height: 22,
    outerWidth: 4.5,
    outerHeight: 13.5,
    innerWidth: 5.5,
    innerHeight: 20,
    plateGap: 1,
    handle: 3,
    borderWidth: 1.6,
    outerRadius: 1.8,
    innerRadius: 2.2,
  },
  mini: {
    width: 19,
    height: 12,
    outerWidth: 2.5,
    outerHeight: 7,
    innerWidth: 3,
    innerHeight: 10.5,
    plateGap: 0.6,
    handle: 1.6,
    borderWidth: 1.2,
    outerRadius: 1,
    innerRadius: 1,
  },
};

const WARMUP: Record<PlateSize, Dimensions> = {
  large: {
    width: 38,
    height: 24,
    outerWidth: 5,
    outerHeight: 15,
    innerWidth: 6,
    innerHeight: 22,
    plateGap: 1.5,
    handle: 3.5,
    borderWidth: 1.8,
    outerRadius: 2,
    innerRadius: 2.5,
  },
  small: {
    width: 26,
    height: 16,
    outerWidth: 3.5,
    outerHeight: 10,
    innerWidth: 4.5,
    innerHeight: 15,
    plateGap: 0.8,
    handle: 2.4,
    borderWidth: 1.4,
    outerRadius: 1.5,
    innerRadius: 1.8,
  },
  mini: {
    width: 19,
    height: 12,
    outerWidth: 2.5,
    outerHeight: 7,
    innerWidth: 3,
    innerHeight: 10.5,
    plateGap: 0.6,
    handle: 1.6,
    borderWidth: 1.2,
    outerRadius: 1,
    innerRadius: 1,
  },
};

// The dashed dumbbell that offers one more set; it has no mini version.
const ADD: Record<PlateSize, { width: number; height: number; weight: number }> = {
  large: { width: 32, height: 22, weight: 9 },
  small: { width: 26, height: 16, weight: 7 },
  mini: { width: 26, height: 16, weight: 7 },
};

const HALO_SPREAD: Record<PlateSize, number> = { large: 4, small: 3, mini: 0 };
const HALO_OPACITY: Record<SetKind, number> = { work: 0.18, warmup: 0.24 };
// Pending non-current dumbbells keep their kind colour at softer contrast so active and done sets pop.
const PENDING_OPACITY = 0.58;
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

/** One set drawn as a lying-down 2-plate-per-side dumbbell (or dashed add slot). */
export function Plate({ kind, state, current, size, held = false, testID }: Props) {
  const colors = useColors();
  const kindColor = kind === 'warmup' ? colors.warmupSet : colors.workSet;

  if (state === 'add') {
    const { width, height, weight } = ADD[size];
    const radius = size === 'mini' ? 2 : 3;
    const addSide = (side: 'left' | 'right') => (
      <View style={[styles.weightSlot, { width: weight, [side]: 0 }]}>
        <View
          style={[
            styles.weight,
            {
              borderRadius: radius,
              backgroundColor: colors.background,
              borderColor: colors.textMuted,
              borderWidth: 1.5,
              borderStyle: 'dashed',
            },
          ]}
        />
      </View>
    );
    return (
      <View
        testID={testID}
        pointerEvents="none"
        style={[{ width, height }, held && { transform: [{ scale: HELD_SCALE }] }]}
      >
        {addSide('left')}
        {addSide('right')}
        <View style={styles.plus}>
          <Icon name="plus" size={size === 'large' ? 14 : 12} color={colors.textSecondary} />
        </View>
      </View>
    );
  }

  const dim = (kind === 'warmup' ? WARMUP : WORK)[size];
  const filled = state === 'done';
  const dimmed = state === 'pending' && !current;
  const spread = HALO_SPREAD[size];
  const barWidth = Math.max(2, dim.width - 2 * (dim.outerWidth + dim.plateGap + dim.innerWidth));
  const plateStyle = (w: number, h: number, r: number) => ({
    width: w,
    height: h,
    borderRadius: r,
    backgroundColor: filled ? kindColor : 'transparent',
    borderColor: kindColor,
    borderWidth: filled ? 0 : dim.borderWidth,
  });

  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[
        styles.dumbbell,
        { width: dim.width, height: dim.height },
        dimmed && { opacity: PENDING_OPACITY },
        held && { transform: [{ scale: HELD_SCALE }] },
      ]}
    >
      {current && spread > 0 ? (
        <View
          style={[
            styles.halo,
            {
              top: -spread,
              bottom: -spread,
              left: -spread,
              right: -spread,
              borderRadius: dim.innerRadius + spread + 2,
              backgroundColor: kindColor,
              opacity: HALO_OPACITY[kind],
            },
          ]}
        />
      ) : null}
      <View style={plateStyle(dim.outerWidth, dim.outerHeight, dim.outerRadius)} />
      <View style={{ width: dim.plateGap }} />
      <View style={plateStyle(dim.innerWidth, dim.innerHeight, dim.innerRadius)} />
      <View
        style={{
          width: barWidth,
          height: dim.handle,
          backgroundColor: kindColor,
        }}
      />
      <View style={plateStyle(dim.innerWidth, dim.innerHeight, dim.innerRadius)} />
      <View style={{ width: dim.plateGap }} />
      <View style={plateStyle(dim.outerWidth, dim.outerHeight, dim.outerRadius)} />
    </View>
  );
}

const styles = StyleSheet.create({
  dumbbell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weightSlot: { position: 'absolute', top: 0, bottom: 0 },
  weight: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  halo: { position: 'absolute' },
  plus: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
