import type { Option } from '@/ui/OptionSheet';

/** What the exercise menu of the set screen offers for the exercise. */
export type ExerciseMenuAction =
  'settings' | 'technique' | 'compare' | 'swap' | 'skip' | 'previous' | 'next';

/**
 * The items of the exercise menu, in their order. "Ajustes do aparelho" is always first, also in an
 * ended workout opened to be corrected, so the menu is never empty. "Exercício anterior" and "Próximo
 * exercício" come last, in yellow, each with the name of its exercise, and only when there is one on
 * that side (the names are null otherwise); they are there in an ended workout too.
 */
export function exerciseMenuOptions(input: {
  ended: boolean;
  canCompare: boolean;
  comparing: boolean;
  /** The line under "Ajustes do aparelho": settingsSummary of what the sheet shows. */
  settingsLine: string;
  /** The name of the exercise "Exercício anterior" goes to; null when there is none. */
  previousName: string | null;
  /** The name of the exercise "Próximo exercício" goes to; null when there is none. */
  nextName: string | null;
  /** The set on the card is a work set by repetitions: "Técnica da série" opens its technique sheet. */
  techniqueAllowed?: boolean;
}): Option<ExerciseMenuAction>[] {
  const options: Option<ExerciseMenuAction>[] = [
    {
      value: 'settings',
      label: 'Ajustes do aparelho',
      icon: 'adjust',
      // In the secondary aqua (the user, 09/12/2026: "deixe o ajuste do aparelho com a cor verde").
      iconTone: 'secondary',
      description: input.settingsLine,
    },
  ];
  if (input.techniqueAllowed) {
    // The flame in the work-set colour (mockup 239 · Telas 2 and 7).
    options.push({
      value: 'technique',
      label: 'Técnica da série',
      icon: 'flame',
      iconTone: 'work',
    });
  }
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
  if (input.previousName !== null) {
    options.push({
      value: 'previous',
      label: 'Exercício anterior',
      icon: 'back',
      description: input.previousName,
      accent: true,
    });
  }
  if (input.nextName !== null) {
    options.push({
      value: 'next',
      label: 'Próximo exercício',
      icon: 'chevron-right',
      description: input.nextName,
      accent: true,
    });
  }
  return options;
}
