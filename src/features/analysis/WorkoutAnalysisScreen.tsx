import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import type { WorkoutAnalysis } from '@/db/repositories/analysisQueries';
import { durationNote } from '@/domain/analysis/durationNote';
import { workoutChanges } from '@/domain/analysis/workoutChanges';
import { compareWork, formatWork, TIMED_SETS_NOTE } from '@/domain/analysis/work';
import { formatDayTitle } from '@/domain/planning/calendar';
import { placeKey } from '@/domain/places';
import { formatMinutes } from '@/domain/workouts/estimate';
import { workoutTitleParts } from '@/domain/workouts/titles';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';
import { Screen } from '@/ui/Screen';
import { TopBar } from '@/ui/TopBar';

import { PlaceLine } from '../places/PlaceLine';
import { ChangesSection } from './ChangesSection';
import { FactTile } from './FactTile';
import { useWorkoutAnalysis } from './useWorkoutAnalysis';
import { WatchSection } from './WatchSection';
import { WorkBarRow } from './WorkBarRow';

const SECOND_MS = 1000;

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** One list of work bars inside a unified surface1 card with line1 dividers (mockups 97 and 100). */
function WorkList({
  items,
  barColor,
}: {
  items: { key: string; label: string; work: number; timedSeconds?: number | null }[];
  barColor?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const biggest = items.reduce((most, item) => Math.max(most, item.work), 0);
  return (
    <View style={styles.listCard}>
      {items.map((item, index) => (
        <WorkBarRow
          key={item.key}
          label={item.label}
          work={item.work}
          fraction={biggest === 0 ? 0 : item.work / biggest}
          barColor={barColor}
          divided={index > 0}
          timedSeconds={item.timedSeconds}
        />
      ))}
    </View>
  );
}

function Analysis({
  analysis,
  onOpenSets,
  onNavigate,
  openOnWatch,
}: {
  analysis: WorkoutAnalysis;
  onOpenSets: () => void;
  onNavigate: (path: string) => void;
  /** Opened from the watch row of Treino concluído: scroll to "Do relógio". */
  openOnWatch: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const scroll = useRef<ScrollViewInstance>(null);
  const scrolledToWatch = useRef(false);
  const { workout, work, previousWork, firstWhere, byExercise, byGroup, hasTimedSets } = analysis;
  const changes = analysis.previous === null ? null : workoutChanges(workout, analysis.previous);
  const place = placeKey(workout.placeId);
  // Over the estimate is worse (red), under it better (green): mockup 196, option 1.
  const duration = durationNote(workout);
  const durationLead =
    duration.lead === null
      ? undefined
      : {
          text: duration.lead.text,
          color: duration.lead.direction === 'up' ? colors.danger : colors.up,
        };
  const completed = workout.status === 'completed';
  // The amount and "a mais" / "a menos" in green or red, the rest of the note grey (mockup 180).
  const workNote = compareWork(work, previousWork, workout, firstWhere);
  const workLead =
    workNote.lead === null
      ? undefined
      : {
          text: workNote.lead.text,
          color: workNote.lead.direction === 'up' ? colors.up : colors.danger,
        };

  return (
    <ScrollView
      ref={scroll}
      style={styles.fill}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.summaryCard}>
        <View style={styles.summaryBody}>
          <View style={styles.titleRow}>
            <TapRoutineTitle
              testID="workout-analysis-title"
              parts={workoutTitleParts(workout)}
              numberOfLines={2}
              boxStyle={styles.titleBox}
              textStyle={styles.title}
            />
            {completed ? (
              <View style={[styles.badge, { backgroundColor: colors.upSurface }]}>
                <Icon name="check" size={12} color={colors.up} />
                <AppText variant="caption" color={colors.up} style={styles.badgeText}>
                  Feito
                </AppText>
              </View>
            ) : (
              <View style={[styles.badge, { backgroundColor: colors.accentTile }]}>
                <Icon name="alert" size={12} color={colors.accent} />
                <AppText variant="caption" color={colors.accent} style={styles.badgeText}>
                  Não concluído
                </AppText>
              </View>
            )}
          </View>
          <View style={styles.metaLine}>
            <AppText variant="label" color={colors.textMuted}>
              {formatDayTitle(workout.date)}
            </AppText>
            {workout.placeName === null ? null : <PlaceLine name={workout.placeName} />}
          </View>

          {/* One fact a line, its note beside the figure (mockup 179, option 2). */}
          <View testID="analysis-facts" style={styles.tiles}>
            <FactTile
              label="Duração"
              icon="clock"
              iconColor={colors.warmup}
              iconBg={colors.warmupTile}
              recessed
              noteBeside
              value={workout.timesKnown ? formatMinutes(workout.elapsedMs / SECOND_MS) : '–'}
              note={duration.rest}
              noteLead={durationLead}
              noteFirstLine={duration.firstLine ?? undefined}
            />
            <FactTile
              label="Trabalho total"
              icon="dumbbell"
              iconColor={colors.accent}
              iconBg={colors.accentTile}
              recessed
              noteBeside
              value={formatWork(work)}
              note={workNote.rest}
              noteLead={workLead}
            />
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver as séries deste treino"
          onPress={onOpenSets}
          style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}
        >
          {/* A loose icon before the text, as "Ver análise deste treino" on the other side (mockup 161). */}
          <View style={styles.linkLeft}>
            <Icon name="file-text" size={16} color={colors.accent} testID="sets-link-icon" />
            <AppText variant="label" color={colors.accent} style={styles.linkText}>
              Ver as séries deste treino
            </AppText>
          </View>
          <Icon name="chevron-right" size={17} color={colors.accent} />
        </Pressable>
      </View>

      {/* The watch's numbers for this workout, when it has an activity (mockup 263 Tela 3). */}
      <WatchSection
        workoutId={workout.id}
        onLayout={(event) => {
          if (!openOnWatch || scrolledToWatch.current) return;
          scrolledToWatch.current = true;
          scroll.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: false });
        }}
      />

      {/* What changed since the previous time comes first (mockup 195, option 2). */}
      <ChangesSection
        changes={changes}
        routineName={workout.routineName}
        onOpenExercise={(exerciseId) => onNavigate(`/analysis/exercise/${exerciseId}`)}
        onOpenGroup={(groupName) => {
          const groupId = analysis.groupIds[groupName];
          if (groupId !== undefined) onNavigate(`/analysis/group/${groupId}?place=${place}`);
        }}
        onOpenRoutine={() =>
          onNavigate(
            `/analysis/routine/${workout.routineId}?variation=${workout.variationIndex}&place=${place}&from=${workout.id}`,
          )
        }
      />

      <AppText variant="caption" color={colors.textMuted} style={styles.section}>
        Trabalho por exercício
      </AppText>
      <WorkList
        barColor={colors.accent}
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
          <AppText variant="caption" color={colors.textMuted} style={styles.section}>
            Trabalho por grupo muscular
          </AppText>
          <WorkList
            barColor={colors.warmup}
            items={byGroup.map((item) => ({ key: item.group, label: item.group, work: item.work }))}
          />
        </>
      ) : null}
    </ScrollView>
  );
}

/**
 * The analysis of one ended workout (mockup 97 Option 1): summary card mirroring 83 with
 * recessed Duração and Trabalho total blocks and "Ver as séries deste treino ›" in the footer,
 * followed by rounded progress bar cards for exercises (blue) and muscle groups (turquoise).
 */
export default function WorkoutAnalysisScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[]; at?: string | string[] }>();
  const read = useWorkoutAnalysis(firstParam(params.id));

  const missing = read.status === 'missing';
  const left = useRef(false);
  useEffect(() => {
    if (!missing || left.current) return;
    left.current = true;
    router.back();
  }, [missing, router]);

  if (read.status === 'failed') {
    return (
      <Screen>
        <TopBar title="Análise do treino" onBack={() => router.back()} />
      </Screen>
    );
  }
  if (read.status !== 'found') return null;
  const { workout } = read.analysis;
  return (
    <Screen>
      <TopBar title="Análise do treino" onBack={() => router.back()} />
      <Analysis
        analysis={read.analysis}
        onOpenSets={() => router.push(`/workout/${workout.id}`)}
        onNavigate={(path) => router.push(path as Href)}
        openOnWatch={firstParam(params.at) === 'watch'}
      />
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fill: { flex: 1 },
    content: { paddingBottom: spacing.xl },
    summaryCard: {
      marginTop: spacing.sm,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    summaryBody: { padding: spacing.md },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    titleBox: { flex: 1 },
    // The size goes on the text: on the box around it, it did nothing and the name came out at 34.
    title: { fontSize: 26, lineHeight: 30 },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: radius.sm,
      marginTop: 2,
    },
    badgeText: { fontFamily: fontFamilies.semiBold },
    metaLine: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: 4,
    },
    tiles: { flexDirection: 'column', gap: 8, marginTop: spacing.md },
    link: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    linkPressed: { backgroundColor: colors.surface2 },
    linkLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    linkText: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 20 },
    section: {
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
      marginLeft: 2,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      fontFamily: fontFamilies.semiBold,
    },
    listCard: {
      paddingHorizontal: 13,
      paddingVertical: 2,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    note: { marginTop: spacing.sm },
  });
