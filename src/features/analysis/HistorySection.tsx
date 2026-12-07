import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';

import type { HistoryFilter } from '@/db/repositories/workoutQueries';
import { groupHistoryByMonth } from '@/domain/analysis/history';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Chip } from '@/ui/Chip';

import { EmptyState } from './EmptyState';
import { HistoryRow } from './HistoryRow';
import { useHistory } from './useHistory';

const FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'completed', label: 'Concluídos' },
  { value: 'incomplete', label: 'Não concluídos' },
];

/** The title of the empty list: the second line only when nothing was ever recorded. */
const EMPTY: Record<HistoryFilter, { title: string; message?: string }> = {
  all: {
    title: 'Nenhum treino por aqui ainda',
    message: 'Os treinos aparecem aqui depois de encerrados.',
  },
  completed: { title: 'Nenhum treino concluído' },
  incomplete: { title: 'Nenhum treino não concluído' },
};

type Props = {
  /** The filter chosen, when the caller keeps it (so it survives leaving the section). */
  filter?: HistoryFilter;
  onFilterChange?: (filter: HistoryFilter) => void;
};

/**
 * The "Treinos" section of the analyses (mockup 96 Option 2): global 89 tinted filter chips
 * and ended workouts grouped by month inside unified surface1 + line1 cards.
 */
export function HistorySection({ filter: given, onFilterChange }: Props) {
  const colors = useColors();
  const router = useRouter();
  const [own, setOwn] = useState<HistoryFilter>('all');
  const filter = given ?? own;
  const setFilter = (next: HistoryFilter) => {
    setOwn(next);
    onFilterChange?.(next);
  };
  const items = useHistory(filter);
  const sections = useMemo(
    () => groupHistoryByMonth(items).map(({ title, items: data }) => ({ title, data })),
    [items],
  );
  const empty = EMPTY[filter];

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        {FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={filter === option.value}
            onPress={() => setFilter(option.value)}
          />
        ))}
      </View>
      <SectionList
        showsVerticalScrollIndicator={false}
        testID="history-list"
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index, section }) => (
          <HistoryRow
            item={item}
            first={index === 0}
            last={index === section.data.length - 1}
            onPress={() => router.push(`/analysis/workout/${item.id}`)}
          />
        )}
        renderSectionHeader={({ section }) => (
          <AppText variant="caption" color={colors.textMuted} style={styles.month}>
            {section.title}
          </AppText>
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyState icon="chart" title={empty.title} message={empty.message} />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  // In capitals like the labels of the workout analysis and the week (mockup 165, D31).
  month: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    marginLeft: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontFamily: fontFamilies.semiBold,
  },
  listContent: { paddingBottom: spacing.xl },
  // Mockup 15, ".quiet": 96 below the filters.
  empty: { marginTop: 96 },
});
