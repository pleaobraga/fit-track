import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { matchesQuery } from '@/domain/text';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Chip } from '@/ui/Chip';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { SearchField } from '@/ui/SearchField';

import { ExerciseRow } from './ExerciseRow';
import { HeaderButton } from './HeaderButton';
import { useExercises } from './useExercises';
import { useMuscleGroups } from './useMuscleGroups';

export default function ExerciseListScreen() {
  const router = useRouter();
  const { items } = useExercises();
  const { items: archived } = useExercises({ archived: true });
  const groups = useMuscleGroups();
  const [query, setQuery] = useState('');
  const [chosenGroupId, setChosenGroupId] = useState<string | null>(null);

  // A user-created group disappears when its last exercise is moved away.
  const groupId = groups.some((group) => group.id === chosenGroupId) ? chosenGroupId : null;

  const visible = useMemo(
    () =>
      items.filter(
        (item) =>
          (groupId === null || item.group.id === groupId) &&
          matchesQuery([item.name, item.group.name], query),
      ),
    [items, groupId, query],
  );

  return (
    <Screen inTab>
      <View style={styles.header}>
        <AppText variant="title" numberOfLines={1} style={styles.title}>
          Exercícios
        </AppText>
        <HeaderButton label="Novo" icon="plus" onPress={() => router.push('/exercises/new')} />
      </View>
      <SearchField value={query} onChangeText={setQuery} placeholder="Buscar exercício" />
      <ScrollView
        testID="group-filter"
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.filterStrip}
        contentContainerStyle={styles.filterContent}
      >
        <Chip label="Todos" selected={groupId === null} onPress={() => setChosenGroupId(null)} />
        {groups.map((group) => (
          <Chip
            key={group.id}
            label={group.name}
            selected={groupId === group.id}
            onPress={() => setChosenGroupId(group.id)}
          />
        ))}
      </ScrollView>
      <FlatList
        testID="exercise-list"
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ExerciseRow
            item={item}
            query={query}
            onPress={() => router.push(`/exercises/${item.id}`)}
          />
        )}
        // The first screenful plus some, so a filter by group (13 for "Costas") renders at once.
        initialNumToRender={20}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <AppText variant="body" color={colors.textMuted} style={styles.empty}>
            Nenhum exercício encontrado
          </AppText>
        }
        ListFooterComponent={
          archived.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/exercises/archived')}
              style={styles.archivedLink}
            >
              <AppText variant="label" color={colors.textMuted}>
                {`Exercícios arquivados (${archived.length})`}
              </AppText>
              <Icon name="chevron-right" size={17} color={colors.textMuted} />
            </Pressable>
          ) : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: { flex: 1 },
  // A horizontal ScrollView may shrink by default, which cut the chips; keep its content height.
  filterStrip: {
    flexGrow: 0,
    flexShrink: 0,
    marginHorizontal: -spacing.xl,
    marginVertical: spacing.sm,
  },
  filterContent: { gap: 6, paddingHorizontal: spacing.xl },
  listContent: { paddingBottom: spacing.xl },
  empty: { paddingVertical: spacing.xxl, textAlign: 'center' },
  archivedLink: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
    paddingHorizontal: 2,
  },
});
