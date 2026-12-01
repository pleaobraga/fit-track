import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { WorkoutAnalysis } from '@/db/repositories/analysisQueries';
import { formatTime } from '@/domain/dates';
import { compareWorkText, formatWork } from '@/domain/analysis/work';
import { formatDayTitle } from '@/domain/planning/calendar';
import { formatMinutes } from '@/domain/workouts/estimate';
import { workoutTitle } from '@/domain/workouts/titles';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';

import { StatusMark } from '../workout/StatusMark';
import { useWorkoutAnalysis } from './useWorkoutAnalysis';
import { WorkBarRow } from './WorkBarRow';

const SECOND_MS = 1000;

/** The sentence every screen uses to say timed sets are not part of the work. */
const TIMED_SETS_NOTE = 'Séries por tempo não entram no trabalho (carga × repetições).';

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** A card of the pair at the top (mockup 09, ".tile2"): a label, the figure and a line under it. */
function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <View style={styles.tile}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <AppText variant="number" style={styles.tileValue}>
        {value}
      </AppText>
      <AppText variant="caption" color={colors.textMuted} style={styles.tileNote}>
        {note}
      </AppText>
    </View>
  );
}

/** One list of the work, each row as long as its share of the biggest work of the list. */
function WorkList({
  items,
}: {
  items: { key: string; label: string; work: number; timedSeconds?: number | null }[];
}) {
  const biggest = items.reduce((most, item) => Math.max(most, item.work), 0);
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <WorkBarRow
          key={item.key}
          label={item.label}
          work={item.work}
          fraction={biggest === 0 ? 0 : item.work / biggest}
          timedSeconds={item.timedSeconds}
        />
      ))}
    </View>
  );
}

function Analysis({ analysis, onOpenDay }: { analysis: WorkoutAnalysis; onOpenDay: () => void }) {
  const { workout, work, previousWork, byExercise, byGroup, hasTimedSets } = analysis;
  const estimate = formatMinutes(workout.estimatedSeconds);
  const durationNote = workout.timesKnown
    ? `${formatTime(workout.startedAt)} a ${formatTime(workout.endedAt ?? workout.startedAt)}, previsto ${estimate}`
    : `horário não informado, previsto ${estimate}`;

  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <AppText variant="title" numberOfLines={2} style={styles.title}>
        {workoutTitle(workout)}
      </AppText>
      <View style={styles.statusLine}>
        {workout.status === 'completed' ? (
          <StatusMark tone="done" label="concluído" />
        ) : (
          <StatusMark tone="incomplete" label="não concluído" />
        )}
        <AppText variant="label" color={colors.textMuted}>
          {formatDayTitle(workout.date)}
        </AppText>
      </View>

      <View style={styles.tiles}>
        <Tile
          label="Duração"
          value={workout.timesKnown ? formatMinutes(workout.elapsedMs / SECOND_MS) : '–'}
          note={durationNote}
        />
        <Tile
          label="Trabalho total"
          value={formatWork(work)}
          note={compareWorkText(work, previousWork, workout)}
        />
      </View>

      <AppText variant="label" color={colors.textMuted} style={styles.section}>
        Trabalho por exercício
      </AppText>
      <WorkList
        items={byExercise.map((item) => ({
          key: item.id,
          label: item.name,
          work: item.work,
          timedSeconds: item.timedSeconds,
        }))}
      />
      {hasTimedSets ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.note}>
          {TIMED_SETS_NOTE}
        </AppText>
      ) : null}

      {byGroup.length > 0 ? (
        <>
          <AppText variant="label" color={colors.textMuted} style={styles.section}>
            Trabalho por grupo muscular
          </AppText>
          <WorkList
            items={byGroup.map((item) => ({ key: item.group, label: item.group, work: item.work }))}
          />
        </>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={onOpenDay}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}
      >
        <AppText variant="label" color={colors.accent} style={styles.linkText}>
          Ver as séries deste treino
        </AppText>
        <Icon name="chevron-right" size={17} color={colors.accent} />
      </Pressable>
    </ScrollView>
  );
}

/**
 * The analysis of one ended workout (mockup 09, frame 2; 15, frame 5): its duration against the
 * estimate, its work against the previous time of the same variation, and the work by exercise
 * and by muscle group. A workout that does not exist or is still running has no analysis: the
 * screen goes back, once, and draws nothing meanwhile.
 */
export default function WorkoutAnalysisScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const read = useWorkoutAnalysis(firstParam(params.id));

  const missing = read.status === 'missing';
  const left = useRef(false);
  useEffect(() => {
    if (!missing || left.current) return;
    left.current = true;
    router.back();
    // `router` may be a new object on every render; only the workout being missing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (read.status !== 'found') return null;
  const { workout } = read.analysis;
  return (
    <Screen>
      <TopBar title="Análise do treino" onBack={() => router.back()} />
      <Analysis
        analysis={read.analysis}
        onOpenDay={() =>
          router.push({ pathname: '/calendar', params: { view: 'day', date: workout.date } })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: spacing.lg },
  // Mockup 09: the name at 28 px, the status and the date 6 px under it.
  title: { marginTop: spacing.md, fontSize: 28, lineHeight: 30 },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  tiles: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  tile: {
    flex: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface1,
  },
  tileValue: { fontSize: 26, lineHeight: 31 },
  tileNote: { fontSize: 11, lineHeight: 15 },
  section: { marginTop: spacing.lg },
  list: { marginTop: spacing.xs },
  note: { marginTop: spacing.sm },
  link: {
    minHeight: 44,
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkText: { fontFamily: fontFamilies.medium, fontSize: 14, lineHeight: 20 },
  pressed: { opacity: 0.6 },
});
