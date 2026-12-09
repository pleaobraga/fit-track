import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { pauseWorkout, resumeWorkout } from '@/db/repositories/workoutLifecycle';
import { formatTime } from '@/domain/dates';
import { formatHoursMinutes } from '@/domain/duration';
import { hasAnyDoneSet } from '@/domain/workouts/progress';
import { elapsedNow } from '@/domain/workouts/timing';
import { workoutTitleParts } from '@/domain/workouts/titles';
import type { Workout } from '@/domain/workouts/types';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon, type IconName } from '@/ui/Icon';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';
import { slopTo48 } from '@/ui/touch';

import { OutlinedAction } from '../routines/OutlinedAction';
import { useFinishWorkout } from './useFinishWorkout';
import { useFootGuard } from './useFootGuard';
import { useNow } from './useNow';
import { notifyWorkoutsChanged } from './useWorkout';

const SCREEN = 'Treino';
const CLOCK_REFRESH_MS = 20_000;
const SECOND_MS = 1000;

type Props = {
  workout: Workout;
  /** What sits on the left while the workout runs: the way back to the summary. */
  left: ReactNode;
  /** Buttons drawn left of the pause button, only while the workout runs. */
  actions?: ReactNode;
  /** Hides the pause button while the workout runs (e.g. summary edit mode). */
  hidePause?: boolean;
};

/**
 * A square button of the top bar. Active, the outline and the icon take the accent colour and the
 * button says it is selected. Disabled, it takes no touch and its icon is faint. Filled, it is the
 * main action of the bar: the accent colour all over, with a dark icon.
 */
export function TopBarIconButton({
  icon,
  label,
  active = false,
  filled = false,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  filled?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      // Drawn 44 dp; the touch reaches 48 dp (validation point F).
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        active && styles.iconButtonOn,
        filled && styles.iconButtonFilled,
        pressed && (filled ? styles.pressedFilled : styles.pressed),
      ]}
    >
      <Icon
        name={icon}
        size={filled ? 20 : 18}
        color={
          disabled
            ? colors.textFaint
            : filled
              ? colors.onAccent
              : active
                ? colors.accent
                : undefined
        }
      />
    </Pressable>
  );
}

/** Pause pill on the exercise screen: pause icon beside the live HH:MM workout timer. */
function PauseTimerPill({ workout, onPress }: { workout: Workout; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const now = useNow(CLOCK_REFRESH_MS);
  const elapsed = formatHoursMinutes(elapsedNow(workout, now) / SECOND_MS);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Pausar treino"
      // Drawn 44 dp; the touch reaches 48 dp (validation point F).
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={({ pressed }) => [styles.pausePill, pressed && styles.pressed]}
    >
      <Icon name="pause" size={15} color={colors.textSecondary} />
      <AppText variant="label" color={colors.textSecondary} style={styles.pauseTimer}>
        {elapsed}
      </AppText>
    </Pressable>
  );
}

/**
 * The top of the workout screens. Running, it holds `left` and the button that pauses. Paused,
 * it holds the workout's name on the left and "Encerrar" in red on the right, with a note of
 * when it was paused (resuming moves to `ResumeWorkoutFoot` at the bottom, mockup 106 option 1).
 * "Encerrar" takes no press for `ACTION_CHANGE_GUARD_MS` after the pause.
 */
export function WorkoutTopBar({ workout, left, actions, hidePause = false }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const attempt = useAttempt(SCREEN);
  const { finish } = useFinishWorkout(workout);
  // "Encerrar" is drawn where the pause button was: it ignores the second tap of a double tap on
  // the pause, which would end the workout (and discard one with no set done) without asking.
  const justPaused = useFootGuard(workout.pausedAt === null ? 'running' : 'paused', false, {
    atMount: false,
  });
  // A workout with no set done would be discarded: it is asked first (point 5 of the audit).
  const [discardAsked, setDiscardAsked] = useState(false);
  const end = () => {
    if (justPaused()) return;
    if (hasAnyDoneSet(workout.exercises)) finish();
    else setDiscardAsked(true);
  };

  const pause = () => {
    if (attempt('pausar treino', () => pauseWorkout(db, workout.id))) notifyWorkoutsChanged();
  };

  if (workout.pausedAt === null) {
    return (
      <View style={styles.row}>
        <View style={styles.left}>{left}</View>
        {actions}
        {hidePause ? null : <PauseTimerPill workout={workout} onPress={pause} />}
      </View>
    );
  }

  return (
    <View style={styles.column}>
      <View style={styles.row}>
        <TapRoutineTitle
          testID="workout-top-title"
          parts={workoutTitleParts(workout)}
          variant="heading"
          numberOfLines={1}
          boxStyle={styles.title}
        />
        <OutlinedAction label="Encerrar" icon="stop" color={colors.danger} onPress={end} />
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
      <DiscardWorkoutDialog
        visible={discardAsked}
        onDiscard={() => {
          setDiscardAsked(false);
          finish();
        }}
        onClose={() => setDiscardAsked(false)}
      />
    </View>
  );
}

/**
 * "Nenhuma série feita. Descartar este treino?", asked before a workout with no set done ends from
 * a screen. "Descartar" takes no press for `ACTION_CHANGE_GUARD_MS` after the question opens.
 */
function DiscardWorkoutDialog({
  visible,
  onDiscard,
  onClose,
}: {
  visible: boolean;
  onDiscard: () => void;
  onClose: () => void;
}) {
  const justOpened = useFootGuard(visible ? 'asked' : 'closed', false, { atMount: false });
  return (
    <ConfirmDialog
      visible={visible}
      title="Nenhuma série feita. Descartar este treino?"
      confirmLabel="Descartar"
      cancelLabel="Voltar ao treino"
      danger
      onConfirm={() => {
        if (!justOpened()) onDiscard();
      }}
      onCancel={onClose}
    />
  );
}

/**
 * Full-width active footer shown while the workout is paused (mockup 106 option 1):
 * play icon + "Continuar treino" on the left and the frozen HH:MM elapsed time pill on the right.
 */
export function ResumeWorkoutFoot({ workout }: { workout: Workout }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const attempt = useAttempt(SCREEN);
  const elapsed = formatHoursMinutes(workout.elapsedMs / SECOND_MS);
  const resume = () => {
    if (attempt('continuar treino', () => resumeWorkout(db, workout.id))) notifyWorkoutsChanged();
  };
  return (
    <View style={styles.resumeFoot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continuar treino"
        onPress={resume}
        style={({ pressed }) => [styles.resumeButton, pressed && styles.pressedFilled]}
      >
        <View style={styles.resumeLeft}>
          <Icon name="play" size={18} color={colors.onAccent} />
          <AppText variant="heading" color={colors.onAccent} style={styles.resumeLabel}>
            Continuar treino
          </AppText>
        </View>
        <View style={styles.resumeTimePill}>
          <Icon name="clock" size={13} color={colors.onAccent} />
          <AppText variant="label" color={colors.onAccent} style={styles.resumeTimeText}>
            {elapsed}
          </AppText>
        </View>
      </Pressable>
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
  const styles = useThemedStyles(createStyles);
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

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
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
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pausePill: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    pauseTimer: {
      fontFamily: fontFamilies.semiBold,
      fontVariant: ['tabular-nums'],
    },
    iconButtonOn: { borderColor: colors.accent },
    iconButtonFilled: { borderColor: colors.accentFill, backgroundColor: colors.accentFill },
    pressed: { backgroundColor: colors.surface2 },
    pressedFilled: { opacity: 0.85 },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.lg,
      backgroundColor: colors.surface1,
    },
    noticeText: { flex: 1, gap: 2 },
    resumeFoot: { paddingTop: spacing.md },
    resumeButton: {
      minHeight: 52,
      paddingLeft: 18,
      paddingRight: 14,
      borderRadius: radius.lg,
      backgroundColor: colors.accentFill,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    resumeLeft: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    resumeLabel: { fontFamily: fontFamilies.semiBold, fontSize: 16 },
    resumeTimePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 9,
      borderWidth: 1,
      backgroundColor: colors.onAccentPill,
      borderColor: colors.onAccentPillLine,
    },
    resumeTimeText: {
      fontFamily: fontFamilies.semiBold,
      fontVariant: ['tabular-nums'],
    },
    dim: { flex: 1 },
    dimmed: { opacity: 0.35 },
  });
