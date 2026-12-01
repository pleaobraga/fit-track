import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatLongDate, formatTime } from '@/domain/dates';
import { formatMinutes } from '@/domain/workouts/estimate';
import { elapsedNow } from '@/domain/workouts/timing';
import { workoutTitle } from '@/domain/workouts/titles';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';

import { IncompleteBanner } from './IncompleteBanner';
import { StartRow } from './StartRow';
import { openWorkoutExercise, useToday } from './useToday';
import { WorkoutCard } from './WorkoutCard';

const SECOND_MS = 1000;

function SectionLabel({ children }: { children: string }) {
  return (
    <AppText variant="label" color={colors.textMuted} style={styles.section}>
      {children}
    </AppText>
  );
}

export default function TodayScreen() {
  const router = useRouter();
  const { active, incomplete, doneToday, options } = useToday();
  const now = new Date();
  const [onlyIncomplete] = incomplete;

  const openIncomplete = () =>
    router.push(
      incomplete.length === 1 && onlyIncomplete
        ? `/workout/${onlyIncomplete.id}`
        : '/workouts/incomplete',
    );

  return (
    <Screen inTab scroll>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title" numberOfLines={1}>
            Hoje
          </AppText>
          <AppText variant="body" color={colors.textSecondary}>
            {formatLongDate(now)}
          </AppText>
        </View>
        <IconButton
          icon="settings"
          accessibilityLabel="Configurações"
          onPress={() => router.push('/settings')}
        />
      </View>

      <IncompleteBanner items={incomplete} today={now} onPress={openIncomplete} />

      {active ? (
        <>
          <SectionLabel>Em andamento</SectionLabel>
          <WorkoutCard
            testID={`workout-card-${active.id}`}
            title={workoutTitle(active)}
            detail={`início ${formatTime(active.startedAt)}, ${formatMinutes(
              elapsedNow(active, now.getTime()) / SECOND_MS,
            )}`}
            groups={[...new Set(active.exercises.map((item) => item.groupName))]}
          >
            <Button
              label="Continuar treino"
              icon="play"
              variant="primary"
              onPress={() => openWorkoutExercise(router, active)}
            />
          </WorkoutCard>
        </>
      ) : (
        <>
          {doneToday.length > 0 ? (
            <>
              <SectionLabel>Feito hoje</SectionLabel>
              {doneToday.map((item) => (
                <WorkoutCard
                  key={item.id}
                  testID={`workout-card-${item.id}`}
                  title={item.title}
                  detail={`${formatTime(item.startedAt)} a ${formatTime(
                    item.endedAt ?? item.startedAt,
                  )}, ${formatMinutes(item.durationMs / SECOND_MS)}`}
                  groups={item.groups}
                  notConcluded={item.status === 'incomplete'}
                  onPress={() => router.push(`/workout/${item.id}`)}
                />
              ))}
            </>
          ) : null}

          {options.length > 0 ? (
            <>
              <SectionLabel>Fichas</SectionLabel>
              {options.map((option) => (
                <StartRow
                  key={option.routineId}
                  option={option}
                  onStart={() =>
                    router.push({
                      pathname: '/workout/review',
                      params: { routineId: option.routineId },
                    })
                  }
                />
              ))}
            </>
          ) : (
            <View style={styles.empty}>
              <AppText variant="body" color={colors.textMuted} style={styles.emptyText}>
                Você ainda não tem fichas.
              </AppText>
              <Button
                label="Criar ficha"
                variant="outline"
                onPress={() => router.push('/routines/new')}
              />
            </View>
          )}
        </>
      )}
      <View style={styles.end} />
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
  },
  headerText: { flex: 1 },
  section: { marginTop: spacing.xl },
  empty: { paddingVertical: spacing.xxl, gap: spacing.lg },
  emptyText: { textAlign: 'center' },
  end: { height: spacing.xl },
});
