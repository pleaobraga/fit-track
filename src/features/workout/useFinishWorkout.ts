import { useRouter } from 'expo-router';
import { useRef } from 'react';

import { useDb } from '@/db/DbProvider';
import { finishWorkout, type FinishOutcome } from '@/db/repositories/workoutLifecycle';
import type { Workout } from '@/domain/workouts/types';
import { useAttempt } from '@/errors/useAttempt';
import { useToast } from '@/ui/toast/useToast';

import { notifyWorkoutsChanged } from './useWorkout';

const SCREEN = 'Treino';

/**
 * The one way to end a workout from a screen. It writes the end, closes the workout screens,
 * tells the other screens, and, when the workout was kept, opens it as the ended workout over
 * Today ("Treino concluído" or "Treino não concluído"), so going back from there lands on Today.
 * A workout with no set done is discarded instead: the user stays on Today.
 *
 * Pressed twice, it ends the workout once.
 */
export function useFinishWorkout(workout: Workout): { finish: () => void } {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  // Set at the first press and kept: the workout ends once, and the screens close after it.
  const ending = useRef(false);

  const finish = () => {
    if (ending.current) return;
    ending.current = true;
    // Written inside the attempt; the cast stops TypeScript from narrowing it to this first value.
    let outcome = 'discarded' as FinishOutcome;
    const done = attempt('encerrar treino', () => {
      outcome = finishWorkout(db, workout.id);
    });
    if (!done) {
      ending.current = false;
      return;
    }
    // The screens close first: the one that is leaving must not be redrawn as an ended workout.
    router.dismissAll();
    notifyWorkoutsChanged();
    if (outcome === 'discarded') {
      toast.show({ message: 'Treino descartado' });
      return;
    }
    // No toast here: the screen that opens already says the workout ended, and how. Ended just now,
    // it may offer to save its list for its place (part 5).
    router.push(`/workout/${workout.id}?offer=place`);
  };

  return { finish };
}
