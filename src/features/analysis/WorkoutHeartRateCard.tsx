import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import type { GarminActivity } from '@/db/repositories/garminQueries';
import { getWorkout } from '@/db/repositories/workouts';
import { averageOf, decodeSamples, maxOf } from '@/domain/garmin/heartRate';
import {
  doneSetsOf,
  exerciseBands,
  peakOf,
  setBands,
  type SetBand,
} from '@/domain/garmin/setBands';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ChipStrip } from '@/ui/ChipStrip';
import { Icon } from '@/ui/Icon';

import { HeartRateChart } from '../body/charts/HeartRateChart';

const WHOLE = 'whole';
/** The longest chip name; a longer one is cut with "…". */
const CHIP_LETTERS = 18;

export function chipLabel(name: string): string {
  return name.length <= CHIP_LETTERS ? name : `${name.slice(0, CHIP_LETTERS - 1).trimEnd()}…`;
}

function parseMarks(text: string | null): [number, number][] {
  if (text === null) return [];
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value)
      ? value.filter(
          (item): item is [number, number] =>
            Array.isArray(item) && typeof item[0] === 'number' && typeof item[1] === 'number',
        )
      : [];
  } catch {
    return [];
  }
}

/**
 * "Batimento no treino" (mockup 265 Telas 1 and 2): the heart rate along the whole workout,
 * each exercise as a band; a chip per exercise opens the line of that exercise alone, with its
 * sets as bands and the peak over each work set. Nothing when the file had no heart rate.
 */
export function WorkoutHeartRateCard({ activity }: { activity: GarminActivity }) {
  const db = useDb();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [chosen, setChosen] = useState(WHOLE);

  const data = useMemo(() => {
    if (
      activity.hrSamples === null ||
      activity.hrStartedAt === null ||
      activity.workoutId === null
    ) {
      return null;
    }
    const workout = getWorkout(db, activity.workoutId);
    if (workout === null) return null;
    const samples = decodeSamples(activity.hrSamples, activity.hrStartedAt, 1);
    const bands = setBands(doneSetsOf(workout), parseMarks(activity.setMarks), workout);
    return { workout, samples, bands, blocks: exerciseBands(bands) };
  }, [db, activity]);

  if (data === null || maxOf(data.samples) === null) return null;
  const { workout, samples, bands, blocks } = data;
  const from = activity.startedAt;
  const to = activity.endedAt;
  const average = activity.averageHr ?? averageOf(samples);
  const max = activity.maxHr ?? maxOf(samples);
  const done = workout.exercises.filter((exercise) =>
    bands.some((band) => band.exerciseId === exercise.exerciseId),
  );
  const chips = [
    { key: WHOLE, label: 'Treino inteiro' },
    ...done.map((exercise) => ({
      key: exercise.exerciseId,
      label: chipLabel(exercise.exerciseName),
    })),
  ];
  const current = done.find((exercise) => exercise.exerciseId === chosen) ?? null;
  const currentBands = current === null ? [] : bands.filter((b) => b.exerciseId === chosen);

  return (
    <View style={styles.card} testID="heart-rate-card">
      <AppText variant="body" style={styles.title}>
        Batimento no treino
      </AppText>
      <View style={styles.stats}>
        {average === null ? null : (
          <View style={styles.stat}>
            <Icon name="heart-pulse" size={14} color={colors.danger} />
            <AppText variant="number" style={styles.statValue}>
              {String(average)}
            </AppText>
            <AppText variant="caption" color={colors.textMuted} style={styles.statUnit}>
              média
            </AppText>
          </View>
        )}
        {max === null ? null : (
          <View style={styles.stat}>
            <Icon name="trending-up" size={14} color={colors.danger} />
            <AppText variant="number" style={styles.statValue}>
              {String(max)}
            </AppText>
            <AppText variant="caption" color={colors.textMuted} style={styles.statUnit}>
              máx.
            </AppText>
          </View>
        )}
      </View>
      <HeartRateChart
        testID="heart-rate-whole"
        samples={samples}
        from={from}
        to={to}
        height={current === null ? 120 : 54}
        grid
        times
        bands={blocks.map((block) => ({
          start: block.start,
          end: block.end,
          color: block.exerciseId === chosen ? colors.accent : colors.surface0,
          opacity: block.exerciseId === chosen ? 0.22 : block.exerciseIndex % 2 ? 1 : 0,
        }))}
      />
      <View style={styles.chips}>
        <ChipStrip testID="heart-rate-chips" choices={chips} value={chosen} onChange={setChosen} />
      </View>
      {current === null ? null : (
        <View style={styles.exercise} testID="heart-rate-exercise">
          <AppText variant="body" style={styles.exerciseName} numberOfLines={1}>
            {current.exerciseName}
          </AppText>
          <ExerciseChart bands={currentBands} samples={samples} />
        </View>
      )}
    </View>
  );
}

function ExerciseChart({
  bands,
  samples,
}: {
  bands: SetBand[];
  samples: ReturnType<typeof decodeSamples>;
}) {
  const colors = useColors();
  const first = bands[0];
  const last = bands[bands.length - 1];
  if (first === undefined || last === undefined) return null;
  const colorOf = (band: SetBand) => (band.kind === 'warmup' ? colors.warmupSet : colors.workSet);
  const middle = (band: SetBand) => (band.start + band.end) / 2;
  return (
    <HeartRateChart
      testID="heart-rate-exercise-chart"
      samples={samples}
      from={first.start - 15_000}
      to={last.end + 90_000}
      height={110}
      bands={bands.map((band) => ({
        start: band.start,
        end: band.end,
        color: colorOf(band),
        opacity: 0.22,
      }))}
      peaks={bands.flatMap((band) => {
        const peak = band.kind === 'work' ? peakOf(samples, band) : null;
        return peak === null ? [] : [{ at: middle(band), text: String(peak), color: colors.text }];
      })}
      labels={bands.map((band) => ({ at: middle(band), text: band.label, color: colorOf(band) }))}
    />
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: 8,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    title: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 19, marginBottom: 8 },
    stats: { flexDirection: 'row', gap: 16, marginBottom: 8 },
    stat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    statValue: { fontSize: 20, lineHeight: 24, color: colors.text },
    statUnit: { fontSize: 11.5, lineHeight: 15, marginTop: 3 },
    chips: { marginTop: 10 },
    exercise: {
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
    exerciseName: {
      fontFamily: fontFamilies.semiBold,
      fontSize: 13.5,
      lineHeight: 18,
      marginBottom: 14,
    },
  });
