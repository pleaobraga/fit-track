import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { HeaderButton } from '@/ui/HeaderButton';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';

import { RoutineCard } from './RoutineCard';
import { useRoutines } from './useRoutines';

export default function RoutineListScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { items } = useRoutines();
  const { items: archived } = useRoutines({ archived: true });

  return (
    <Screen inTab>
      <View style={styles.header}>
        <AppText variant="title" numberOfLines={1} style={styles.title}>
          Fichas
        </AppText>
        <HeaderButton label="Nova ficha" icon="plus" onPress={() => router.push('/routines/new')} />
      </View>
      <FlatList
        showsVerticalScrollIndicator={false}
        testID="routine-list"
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <RoutineCard item={item} onPress={() => router.push(`/routines/${item.id}`)} />
        )}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <AppText variant="body" color={colors.textMuted} style={styles.empty}>
            Você ainda não tem fichas.
          </AppText>
        }
        ListFooterComponent={
          archived.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/routines/archived')}
              style={({ pressed }) => [styles.archivedLink, pressed && styles.archivedPressed]}
            >
              <View style={styles.archivedLeft}>
                <Icon name="archive" size={16} color={colors.textMuted} />
                <AppText variant="label" color={colors.textSecondary}>
                  {`Fichas arquivadas (${archived.length})`}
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
      paddingBottom: spacing.xs,
    },
    title: { flex: 1 },
    listContent: { paddingBottom: spacing.xl },
    empty: { paddingVertical: spacing.xxl },
    archivedLink: {
      minHeight: 48,
      marginTop: spacing.lg,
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
