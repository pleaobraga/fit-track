import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { unarchiveExercise, type ExerciseListItem } from '@/db/repositories/exercises';
import { formatDayMonth, parseIsoDate } from '@/domain/dates';
import { useAttempt } from '@/errors/useAttempt';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { TapExerciseName } from '@/ui/fullText/TapToReadWhole';
import { ArchivedFoot } from '@/ui/ArchivedFoot';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import { describeArchivedOn } from '../routines/archivedText';
import { useExercises } from './useExercises';

/**
 * The archived exercises (mockup 176): each one in the card of the Exercícios list, with the
 * recessed foot of the archived routines (archive day and "Reativar").
 */
export default function ArchivedExercisesScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt('Exercícios arquivados');
  const { items, reload } = useExercises({ archived: true });

  const restore = (item: ExerciseListItem) => {
    if (!attempt('reativar exercício', () => unarchiveExercise(db, item.id))) return;
    reload();
    toast.show({ message: 'Exercício reativado' });
  };

  return (
    <Screen>
      <TopBar title="Exercícios arquivados" onBack={() => router.back()} />
      <FlatList
        showsVerticalScrollIndicator={false}
        data={items}
        keyExtractor={(item) => item.id}
        initialNumToRender={20}
        renderItem={({ item }) => (
          <View testID={`archived-row-${item.id}`} style={styles.card}>
            <View style={styles.body}>
              <TapExerciseName
                testID={`archived-title-${item.id}`}
                name={item.name}
                tag={item.group.name}
                renderName={(slot) => (
                  <AppText variant="heading" style={styles.name} {...slot}>
                    {item.name}
                  </AppText>
                )}
              />
              {item.lastDoneOn ? (
                <View style={styles.meta}>
                  <Icon name="calendar" size={13} color={colors.textMuted} />
                  <AppText variant="caption" color={colors.textMuted}>
                    {`última vez em ${formatDayMonth(parseIsoDate(item.lastDoneOn).getTime())}`}
                  </AppText>
                </View>
              ) : null}
            </View>
            <ArchivedFoot
              label={describeArchivedOn(item.archivedAt ?? 0, 'masculine')}
              onRestore={() => restore(item)}
            />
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

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // The card of the Exercícios list (ExerciseRow, mockup 93).
    card: {
      marginBottom: spacing.sm,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    body: {
      minHeight: 48,
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      paddingVertical: 11,
    },
    name: { fontSize: 16 },
    meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    empty: { paddingVertical: spacing.xxl, textAlign: 'center' },
  });
