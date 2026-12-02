import type { Option } from '@/ui/OptionSheet';

/** What the exercise menu of the set screen offers for the exercise. */
export type ExerciseMenuAction = 'compare' | 'swap' | 'skip';

/**
 * The items of the exercise menu, in their order. Part 4 puts "Ajustes do aparelho" first: one more
 * entry here and one more case where the screen handles the pick.
 */
export function exerciseMenuOptions(input: {
  ended: boolean;
  canCompare: boolean;
  comparing: boolean;
}): Option<ExerciseMenuAction>[] {
  const options: Option<ExerciseMenuAction>[] = [];
  if (input.canCompare) {
    options.push({
      value: 'compare',
      label: 'Comparar com a última vez',
      icon: 'history',
      switchValue: input.comparing,
    });
  }
  // An ended workout opened to be corrected has no exercise to swap or skip.
  if (!input.ended) {
    options.push(
      { value: 'swap', label: 'Trocar exercício', icon: 'swap' },
      { value: 'skip', label: 'Pular exercício', icon: 'skip' },
    );
  }
  return options;
}
