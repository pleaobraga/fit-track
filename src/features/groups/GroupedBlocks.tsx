import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';

import { groupsOf } from '@/domain/routines/groups';
import { frameCaption } from '@/domain/workouts/groupRounds';
import type { WorkoutExercise } from '@/domain/workouts/types';
import { spacing } from '@/theme/tokens';

import { GroupFrame } from './GroupFrame';

type Entry = { exercise: WorkoutExercise; position: number };

type Props = {
  entries: readonly Entry[];
  /** Resumo (a workout under way) says the round; Treino encerrado says the count. */
  live: boolean;
  render: (entry: Entry, inner: boolean) => ReactElement;
};

/**
 * The exercise cards of Resumo and Treino encerrado (mockup 233 · Tela 5): the members of a group
 * inside its frame, without the grip, "Bi-set · volta 2 de 4" or "Bi-set · 2 exercícios" on top.
 */
export function GroupedBlocks({ entries, live, render }: Props) {
  const runs = groupsOf(entries.map((entry) => entry.exercise));
  return (
    <>
      {runs.map((run) => {
        const members = entries.slice(run.start, run.start + run.count);
        const first = members[0]!;
        const kind = first.exercise.group?.kind;
        if (run.key === null || !kind) return render(first, false);
        return (
          <GroupFrame
            key={`group-${first.exercise.id}`}
            kind={kind}
            count={run.count}
            caption={frameCaption(
              members.map(({ exercise }) => ({
                name: exercise.exerciseName,
                skipped: exercise.skipped,
                sets: exercise.sets,
              })),
              live,
            )}
            style={styles.frame}
          >
            {members.map((entry) => render(entry, true))}
          </GroupFrame>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  frame: { marginTop: spacing.sm, marginBottom: 0 },
});
