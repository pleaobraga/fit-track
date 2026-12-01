import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { matchesQuery } from '@/domain/text';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { SearchField } from '@/ui/SearchField';

import { INITIAL_ROWS } from '../exercises/useExerciseFilter';
import { AnalysisExerciseRow } from './AnalysisExerciseRow';
import { EmptyState } from './EmptyState';
import { useAnalysisExercises } from './useAnalysisExercises';

/**
 * The "Exercícios" section of the analyses: a search and the exercises that have at least one
 * ended workout; pressing one opens its evolution. The search text is kept here, so it starts
 * empty again when the section is left and chosen again.
 */
export function ExercisesSection() {
  const router = useRouter();
  const exercises = useAnalysisExercises();
  const [query, setQuery] = useState('');
  const visible = useMemo(
    () => exercises.filter((item) => matchesQuery([item.name, item.groupName], query)),
    [exercises, query],
  );

  return (
    <View style={styles.container}>
      <View style={styles.search}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Buscar exercício" />
      </View>
      <FlatList
        testID="analysis-exercise-list"
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <AnalysisExerciseRow
            item={item}
            query={query}
            onPress={() => router.push(`/analysis/exercise/${item.id}`)}
          />
        )}
        initialNumToRender={INITIAL_ROWS}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          exercises.length === 0 ? (
            <View style={styles.empty}>
              <EmptyState
                icon="chart"
                title="Nenhum exercício feito ainda"
                message="Os exercícios aparecem aqui depois do primeiro treino."
              />
            </View>
          ) : (
            <AppText variant="body" color={colors.textMuted} style={styles.noMatch}>
              Nenhum exercício encontrado
            </AppText>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  search: { marginTop: spacing.md, marginBottom: spacing.xs },
  listContent: { paddingBottom: spacing.xl },
  // Mockup 15, ".quiet": 96 below the search, as the history's empty state is below its filters.
  empty: { marginTop: 96 },
  noMatch: { paddingVertical: spacing.xxl, textAlign: 'center' },
});
