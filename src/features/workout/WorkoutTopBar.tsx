import { useRouter } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { finishWorkout, pauseWorkout, resumeWorkout } from '@/db/repositories/workoutLifecycle';
import { formatTime } from '@/domain/dates';
import { workoutShortTitle } from '@/domain/workouts/titles';
import type { Workout } from '@/domain/workouts/types';
import { useAttempt } from '@/errors/useAttempt';
import { colors, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon, type IconName } from '@/ui/Icon';
import { useToast } from '@/ui/toast/useToast';

import { OutlinedAction } from '../routines/OutlinedAction';
import { notifyWorkoutsChanged } from './useWorkout';

const SCREEN = 'Treino';

type Props = {
  workout: Workout;
  /** What sits on the left while the workout runs: the way back to the summary. */
  left: ReactNode;
  /** Buttons drawn left of the pause button, only while the workout runs. */
  actions?: ReactNode;
};

/**
 * A square button of the top bar. Active, the outline and the icon take the accent colour and the
 * button says it is selected.
 */
export function TopBarIconButton({
  icon,
  label,
  active = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        active && styles.iconButtonOn,
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={18} color={active ? colors.accent : undefined} />
    </Pressable>
  );
}

/**
 * The top of the workout screens. Running, it holds `left` and the button that pauses. Paused,
 * it holds the workout's name and the two ways out, "Encerrar" and "Continuar", with a note of
 * when it was paused.
 */
export function WorkoutTopBar({ workout, left, actions }: Props) {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  // Set at the first press and kept: the workout ends once, and the screens close after it.
  const ending = useRef(false);

  const pause = () => {
    if (attempt('pausar treino', () => pauseWorkout(db, workout.id))) notifyWorkoutsChanged();
  };
  const resume = () => {
    if (attempt('continuar treino', () => resumeWorkout(db, workout.id))) notifyWorkoutsChanged();
  };
  const end = () => {
    if (ending.current) return;
    ending.current = true;
    let message = 'Treino encerrado';
    const done = attempt('encerrar treino', () => {
      if (finishWorkout(db, workout.id) === 'discarded') message = 'Treino descartado';
    });
    if (!done) {
      ending.current = false;
      return;
    }
    // The screens close first: the one that is leaving must not be redrawn as an ended workout.
    router.dismissAll();
    notifyWorkoutsChanged();
    toast.show({ message });
  };

  if (workout.pausedAt === null) {
    return (
      <View style={styles.row}>
        <View style={styles.left}>{left}</View>
        {actions}
        <TopBarIconButton icon="pause" label="Pausar treino" onPress={pause} />
      </View>
    );
  }

  return (
    <View style={styles.column}>
      <View style={styles.row}>
        <AppText variant="heading" numberOfLines={1} style={styles.title}>
          {workoutShortTitle(workout)}
        </AppText>
        <OutlinedAction label="Encerrar" icon="stop" color={colors.danger} onPress={end} />
        <Button label="Continuar" icon="play" variant="primary" onPress={resume} />
      </View>
      <View style={styles.notice}>
        <Icon name="pause" size={16} color={colors.textSecondary} />
        <View style={styles.noticeText}>
          <AppText variant="body">{`Treino pausado às ${formatTime(workout.pausedAt)}`}</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            o tempo parado não entra na duração
          </AppText>
        </View>
      </View>
    </View>
  );
}

/**
 * Dims its children and blocks every touch while the workout is paused.
 *
 * `collapsable={false}` keeps it a real view on Android. Paused it is one anyway (it blocks
 * touches); without that it would be flattened away the moment the pause ends, and ending the
 * workout clears the pause. That moves the whole screen under another parent in the update that
 * also swaps the top bar, and Fabric then fails with "The specified child already has a parent".
 */
export function PausedDim({ paused, children }: { paused: boolean; children: ReactNode }) {
  return (
    <View
      collapsable={false}
      style={[styles.dim, paused && styles.dimmed]}
      pointerEvents={paused ? 'none' : 'auto'}
      // A screen reader can still act on an element that touches cannot reach.
      importantForAccessibility={paused ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={paused}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md },
  column: { gap: spacing.md },
  left: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonOn: { borderColor: colors.accent },
  pressed: { backgroundColor: colors.surface2 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface1,
  },
  noticeText: { flex: 1, gap: 2 },
  dim: { flex: 1 },
  dimmed: { opacity: 0.35 },
});
