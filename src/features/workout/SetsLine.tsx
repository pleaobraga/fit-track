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
 * first ones and "e mais N" (mockup 255 · Tela 2); not even the first: cut with "…" at the end.
 */
export function SetsLine({ sets }: Props) {
  const colors = useColors();
  const names = techniqueNameList(sets.map((set) => set.technique ?? null));
  const count = describeSets([...sets]);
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
      style={styles.room}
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
  line: { flexShrink: 1 },
  names: { fontFamily: fontFamilies.medium },
});

/** Which sets carry a technique, for `MiniPlates.marked`. */
export function techniqueMarks(sets: readonly { technique?: Technique | null }[]): boolean[] {
  return sets.map((set) => (set.technique ?? null) !== null);
}
