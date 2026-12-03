import type { Option } from '@/ui/OptionSheet';

/** What the exercise menu of the set screen offers for the exercise. */
export type ExerciseMenuAction = 'settings' | 'compare' | 'swap' | 'skip';

/**
 * The items of the exercise menu, in their order. "Ajustes do aparelho" is always first, also in an
 * ended workout opened to be corrected, so the menu is never empty.
 */
export function exerciseMenuOptions(input: {
  ended: boolean;
  canCompare: boolean;
  comparing: boolean;
  /** The line under "Ajustes do aparelho": settingsSummary of what the sheet shows. */
  settingsLine: string;
}): Option<ExerciseMenuAction>[] {
  const options: Option<ExerciseMenuAction>[] = [
    {
      value: 'settings',
      label: 'Ajustes do aparelho',
      icon: 'adjust',
      description: input.settingsLine,
    },
  ];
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
