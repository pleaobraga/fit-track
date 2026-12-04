import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { HeaderButton } from '@/ui/HeaderButton';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { SearchField } from '@/ui/SearchField';

import { ExerciseRow } from './ExerciseRow';
import { GroupFilterStrip } from './GroupFilterStrip';
import { useExerciseFilter, INITIAL_ROWS } from './useExerciseFilter';
import { useExercises } from './useExercises';
import { useMuscleGroups } from './useMuscleGroups';

export default function ExerciseListScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { items } = useExercises();
  const { items: archived } = useExercises({ archived: true });
  const groups = useMuscleGroups();
  const [query, setQuery] = useState('');
  const { groupId, setGroupId, visible } = useExerciseFilter(items, groups, query);

  return (
    <Screen inTab>
      <View style={styles.header}>
        <AppText variant="title" numberOfLines={1} style={styles.title}>
          Exercícios
        </AppText>
        <HeaderButton label="Novo" icon="plus" onPress={() => router.push('/exercises/new')} />
      </View>
      <SearchField value={query} onChangeText={setQuery} placeholder="Buscar exercício" />
      <GroupFilterStrip groups={groups} selectedId={groupId} onSelect={setGroupId} />
      <FlatList
        showsVerticalScrollIndicator={false}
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
        initialNumToRender={INITIAL_ROWS}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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
              style={({ pressed }) => [styles.archivedLink, pressed && styles.archivedPressed]}
            >
              <View style={styles.archivedLeft}>
                <Icon name="archive" size={16} color={colors.textMuted} />
                <AppText variant="label" color={colors.textSecondary}>
                  {`Exercícios arquivados (${archived.length})`}
                </AppText>
              </View>
              <Icon name="chevron-right" size={17} color={colors.textMuted} />
            </Pressable>
          ) : undefined
        }
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
    },
    title: { flex: 1 },
    listContent: { paddingTop: spacing.xs, paddingBottom: spacing.xl },
    empty: { paddingVertical: spacing.xxl, textAlign: 'center' },
    archivedLink: {
      minHeight: 48,
      marginTop: spacing.md,
      paddingHorizontal: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    archivedPressed: { backgroundColor: colors.surface1 },
    archivedLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  });
