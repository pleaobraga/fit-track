import { describeSets } from '@/domain/routines/validate';
import { techniqueNames } from '@/domain/techniques/text';
import type { Technique } from '@/domain/techniques/types';
import type { SetKind } from '@/domain/workouts/types';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = {
  sets: readonly { kind: SetKind; technique?: Technique | null }[];
};

/**
 * "1 aquec. + 3 trab." beside the small dumbbells of an exercise card, and " · rest-pause" after it
 * in the work colour when its sets have a technique (mockup 232), cut with "…" at the end.
 */
export function SetsLine({ sets }: Props) {
  const colors = useColors();
  const names = techniqueNames(sets.map((set) => set.technique ?? null));
  return (
    <AppText
      variant="caption"
      color={colors.textMuted}
      numberOfLines={names ? 1 : undefined}
      style={names ? { flexShrink: 1 } : undefined}
    >
      {describeSets([...sets])}
      {names ? (
        <AppText
          variant="caption"
          color={colors.workSet}
          style={{ fontFamily: fontFamilies.medium }}
        >
          {` · ${names}`}
        </AppText>
      ) : null}
    </AppText>
  );
}

/** Which sets carry a technique, for `MiniPlates.marked`. */
export function techniqueMarks(sets: readonly { technique?: Technique | null }[]): boolean[] {
  return sets.map((set) => (set.technique ?? null) !== null);
}
