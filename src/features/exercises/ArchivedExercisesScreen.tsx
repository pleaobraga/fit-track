import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { unarchiveExercise, type ExerciseListItem } from '@/db/repositories/exercises';
import { reportError } from '@/errors/reportError';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Tag } from '@/ui/Tag';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { useExercises } from './useExercises';

export default function ArchivedExercisesScreen() {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const { items, reload } = useExercises({ archived: true });

  const restore = (item: ExerciseListItem) => {
    try {
      unarchiveExercise(db, item.id);
      reload();
      toast.show({ message: 'Exercício reativado' });
    } catch (error) {
      reportError(error, { screen: 'Exercícios arquivados', action: 'reativar exercício' });
    }
  };

  return (
    <Screen>
      <TopBar title="Exercícios arquivados" onBack={() => router.back()} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        initialNumToRender={20}
        renderItem={({ item }) => (
          <View testID={`archived-row-${item.id}`} style={styles.row}>
            <View style={styles.text}>
              <AppText variant="heading" style={styles.name}>
                {item.name}
              </AppText>
              <Tag label={item.group.name} />
            </View>
            <Button label="Reativar" variant="outline" onPress={() => restore(item)} />
          </View>
        )}
        ListEmptyComponent={
          <AppText variant="body" color={colors.textMuted} style={styles.empty}>
            Nenhum exercício arquivado
          </AppText>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line1,
  },
  text: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  empty: { paddingVertical: spacing.xxl, textAlign: 'center' },
});
