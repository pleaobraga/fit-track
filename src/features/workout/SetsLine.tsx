import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { describeSets } from '@/domain/routines/validate';
import { namesCandidates, techniqueNameList } from '@/domain/techniques/text';
import type { Technique } from '@/domain/techniques/types';
import type { SetKind } from '@/domain/workouts/types';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { FitFirst } from '@/ui/FitFirst';

type Props = {
  sets: readonly { kind: SetKind; technique?: Technique | null }[];
};

/**
 * "1 aquec. + 3 trab." beside the small dumbbells of an exercise card, and " · rest-pause" after it
 * in the work colour when its sets have a technique (mockup 232). When the names do not fit, the
 * first ones and "e mais N" (mockup 255 · Tela 2); not even the last beside the dumbbells: on a line
 * of its own under them; not even there: cut with "…" at the end.
 */
export function SetsLine({ sets }: Props) {
  const colors = useColors();
  const names = techniqueNameList(sets.map((set) => set.technique ?? null));
  const count = describeSets([...sets]);
  // Not even the shortest form fits beside the dumbbells: the line takes one of its own, under
  // them (mockup 255 · Tela 2), and stays there while the names are the same.
  const key = `${count}|${names.join(',')}`;
  const [below, setBelow] = useState<{ key: string; width: number } | null>(null);
  if (names.length === 0) {
    return (
      <AppText variant="caption" color={colors.textMuted}>
        {count}
      </AppText>
    );
  }
  return (
    <FitFirst
      testID="sets-line"
      // The width of the whole row, so that the row wraps it (a percentage does not, in a row
      // that takes `flex: 1`).
      style={below?.key === key ? [styles.below, { width: below.width }] : styles.room}
      onNoneFits={(width) => {
        if (below?.key !== key) setBelow({ key, width });
      }}
      candidates={namesCandidates(names)}
      render={(candidate) => (
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1} style={styles.line}>
          {count}
          <AppText variant="caption" color={colors.workSet} style={styles.names}>
            {` · ${candidate}`}
          </AppText>
        </AppText>
      )}
    />
  );
}

const styles = StyleSheet.create({
  // Takes the rest of the row, and drops under the dumbbells as before when the row is full.
  room: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 },
  below: { flexGrow: 0, flexShrink: 0, minWidth: 0 },
  line: { flexShrink: 1 },
  names: { fontFamily: fontFamilies.medium },
});

/** Which sets carry a technique, for `MiniPlates.marked`. */
export function techniqueMarks(sets: readonly { technique?: Technique | null }[]): boolean[] {
  return sets.map((set) => (set.technique ?? null) !== null);
}
