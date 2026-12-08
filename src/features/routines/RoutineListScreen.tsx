import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArchivedLink } from '@/ui/ArchivedLink';
import { HeaderButton } from '@/ui/HeaderButton';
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
        <View style={styles.actions}>
          <HeaderButton
            label="Locais"
            icon="map-pin"
            variant="dark"
            onPress={() => router.push('/places')}
          />
          <HeaderButton label="Nova" icon="plus" onPress={() => router.push('/routines/new')} />
        </View>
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
            <View style={styles.archived}>
              <ArchivedLink
                label="Fichas arquivadas"
                count={archived.length}
                onPress={() => router.push('/routines/archived')}
              />
            </View>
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
    actions: { flexDirection: 'row', gap: spacing.sm },
    listContent: { paddingBottom: spacing.xl },
    empty: { paddingVertical: spacing.xxl },
    archived: { marginTop: spacing.lg },
  });
