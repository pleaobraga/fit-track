import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { unarchiveRoutine, type RoutineListItem } from '@/db/repositories/routines';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { describeArchival, describeReactivation } from './archivedText';
import { RoutineGroups } from './RoutineGroups';
import { notifyRoutinesChanged, useRoutines } from './useRoutines';

export default function ArchivedRoutinesScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt('Fichas arquivadas');
  const { items } = useRoutines({ archived: true });

  const restore = (item: RoutineListItem) => {
    if (!attempt('reativar ficha', () => unarchiveRoutine(db, item.id))) return;
    notifyRoutinesChanged();
    toast.show({ message: describeReactivation(item.name) });
  };

  const open = (item: RoutineListItem) => router.push(`/routines/view/${item.id}`);

  return (
    <Screen>
      <TopBar title="Fichas arquivadas" onBack={() => router.back()} />
      <FlatList
        showsVerticalScrollIndicator={false}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View testID={`archived-row-${item.id}`} style={styles.card}>
            <View style={styles.top}>
              <Pressable
                accessibilityRole="button"
                onPress={() => open(item)}
                style={styles.nameTarget}
              >
                <AppText variant="title" numberOfLines={1} style={styles.name}>
                  {item.name}
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => restore(item)}
                style={({ pressed }) => [styles.restore, pressed && styles.pressed]}
              >
                <Icon name="upload" size={17} color={colors.accent} />
                <AppText variant="label" color={colors.accent}>
                  Reativar
                </AppText>
              </Pressable>
            </View>
            {/* The rest of the card opens the routine too; the name is its button for a screen reader. */}
            <Pressable accessible={false} onPress={() => open(item)}>
              <RoutineGroups groups={item.groups} />
              <AppText variant="caption" color={colors.textMuted} style={styles.when}>
                {describeArchival(item.archivedAt ?? 0, item.workoutCount)}
              </AppText>
            </Pressable>
          </View>
        )}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <AppText variant="body" color={colors.textMuted} style={styles.empty}>
            Nenhuma ficha arquivada
          </AppText>
        }
        ListFooterComponent={
          items.length > 0 ? (
            <AppText variant="caption" color={colors.textMuted} style={styles.hint}>
              Fichas arquivadas não entram no calendário. Os treinos feitos com elas continuam no
              histórico e nas análises.
            </AppText>
          ) : undefined
        }
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    listContent: { paddingBottom: spacing.xl },
    // Mockup: 16 radius for the card (the closest token is used).
    card: {
      marginTop: 10,
      paddingVertical: 14,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.xl,
      backgroundColor: colors.surface1,
    },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    nameTarget: { flex: 1, minHeight: 44, justifyContent: 'center' },
    name: { fontSize: 26, lineHeight: typography.title.lineHeight - 8 },
    restore: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    pressed: { opacity: 0.8 },
    when: { marginTop: 10 },
    hint: { marginTop: spacing.lg },
    empty: { paddingVertical: spacing.xxl, textAlign: 'center' },
  });
