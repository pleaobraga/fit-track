import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TitleParts } from '@/domain/workouts/titles';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { CutText } from '@/ui/CutText';
import { ReadWhole } from '@/ui/fullText/ReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { NameWithTag } from '@/ui/NameWithTag';

import { PlaceLine } from '../places/PlaceLine';
import { RoutineGroups } from '../routines/RoutineGroups';

type Props = {
  testID?: string;
  /** The routine name and its variation, which is drawn as a subtitle under the name. */
  title: TitleParts;
  /** Elapsed time text for an active workout (e.g. "26 min"), or total duration for a finished workout. */
  detail: string;
  /** Optional time range shown beside the total duration on a finished workout (e.g. "06:45 – 11:02"). */
  detailSecondary?: string;
  /** Optional completed/total sets text shown alongside elapsed time on an active workout (mockup 76 B2). */
  setsProgress?: string;
  /** The place's name, shown at the foot of the card; null or absent: no place. */
  place?: string | null;
  groups: string[];
  /** Marks a workout that ended without being concluded. */
  notConcluded?: boolean;
  /** Makes the whole card a button. */
  onPress?: () => void;
  /** Below the groups, such as the button that continues the workout. */
  children?: ReactNode;
};

/**
 * A workout of the Treinos screen, in progress (with its button) or done today (to open).
 * Mockup 138, option 1: a rail in the status colour, "Em andamento" above the name (mockup 219),
 * "Feito" and "Não concluído" beside it when it fits there (08/12/2026),
 * the variation as a subtitle and the place at the foot. A workout ended without being concluded
 * has the "Não concluído" tag of the closed workout in the same place, and no rail (mockup 177).
 */
export function WorkoutCard({
  testID,
  title,
  detail,
  detailSecondary,
  setsProgress,
  place = null,
  groups,
  notConcluded = false,
  onPress,
  children,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { name, variation } = title;
  // Cut, the name is shown whole on a long press of the card, or a tap on it when the card opens
  // nothing (the live card) (mockup 223).
  const whole = useCutFullText({ kind: 'routine', parts: title });
  const status = setsProgress ? 'live' : notConcluded ? 'notDone' : onPress ? 'done' : null;
  const body = (
    <View style={styles.body}>
      {status === 'live' ? (
        // "Em andamento" goes above the name, which takes the whole width in up to three lines
        // (mockup 219 · option 1).
        <>
          <View testID="workout-status-row" style={styles.statusRow}>
            <View style={[styles.statusTag, styles.liveTag]}>
              <Icon name="play" size={11} color={colors.live} />
              <AppText variant="caption" color={colors.live} style={styles.statusText}>
                Em andamento
              </AppText>
            </View>
          </View>
          <ReadWhole open={onPress ? undefined : whole.open}>
            <CutText
              testID="workout-name"
              variant="title"
              numberOfLines={3}
              style={styles.name}
              onCutChange={whole.onCutChange}
            >
              {name}
            </CutText>
          </ReadWhole>
        </>
      ) : status !== null ? (
        // "Feito" and "Não concluído" sit beside the name when it fits there, above it otherwise
        // (user, 08/12/2026: "ao lado se couber").
        <ReadWhole open={onPress ? undefined : whole.open}>
          <NameWithTag
            testID="workout-title"
            tag={status === 'done' ? 'Feito' : 'Não concluído'}
            tagNode={
              status === 'done' ? (
                <View style={[styles.statusTag, styles.doneTag]}>
                  <Icon name="check" size={12} color={colors.up} />
                  <AppText variant="caption" color={colors.up} style={styles.statusText}>
                    Feito
                  </AppText>
                </View>
              ) : (
                // The badge of the closed workout, in the place of the other tags (mockup 177).
                <View
                  testID="workout-status-not-done"
                  style={[styles.statusTag, styles.notDoneTag]}
                >
                  <Icon
                    name="alert"
                    size={12}
                    color={colors.accent}
                    testID="workout-status-icon-alert"
                  />
                  <AppText variant="caption" color={colors.accent} style={styles.statusText}>
                    Não concluído
                  </AppText>
                </View>
              )
            }
            apart="above"
            nameLines={3}
            onCutChange={whole.onCutChange}
            renderName={(slot) => (
              <AppText variant="title" style={styles.name} {...slot}>
                {name}
              </AppText>
            )}
          />
        </ReadWhole>
      ) : (
        <ReadWhole open={onPress ? undefined : whole.open}>
          <CutText
            testID="workout-name"
            variant="title"
            numberOfLines={3}
            style={styles.name}
            onCutChange={whole.onCutChange}
          >
            {name}
          </CutText>
        </ReadWhole>
      )}
      {variation ? (
        <AppText variant="label" color={colors.accent} style={styles.variation}>
          {variation}
        </AppText>
      ) : null}
      <RoutineGroups groups={groups} />
      {setsProgress ? (
        <View style={styles.stats}>
          <View style={styles.statBox}>
            <AppText variant="caption" color={colors.textMuted}>
              Séries feitas
            </AppText>
            <View style={styles.statValueRow}>
              <View style={[styles.statIcon, { backgroundColor: colors.accentTile }]}>
                <Icon name="dumbbell" size={14} color={colors.accent} />
              </View>
              <AppText variant="heading" color={colors.text} style={styles.statValue}>
                {setsProgress}
              </AppText>
            </View>
          </View>
          <View style={styles.statBox}>
            <AppText variant="caption" color={colors.textMuted}>
              Decorrido
            </AppText>
            <View style={styles.statValueRow}>
              <View style={[styles.statIcon, { backgroundColor: colors.warmupTile }]}>
                <Icon name="clock" size={14} color={colors.warmup} />
              </View>
              <AppText variant="heading" color={colors.text} style={styles.statValue}>
                {detail}
              </AppText>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.splitBar}>
          <View style={styles.splitHalf}>
            <Icon name="clock" size={15} color={colors.accent} />
            <AppText variant="label" color={colors.text} style={styles.splitDuration}>
              {detail}
            </AppText>
          </View>
          {detailSecondary ? (
            <>
              <View style={styles.splitDivider} />
              <View style={[styles.splitHalf, styles.splitRangeHalf]}>
                <Icon name="play" size={13} color={colors.warmup} />
                <AppText variant="label" color={colors.textSecondary}>
                  {detailSecondary}
                </AppText>
              </View>
            </>
          ) : null}
        </View>
      )}
      {children ? <View style={styles.action}>{children}</View> : null}
    </View>
  );
  const foot =
    place !== null || onPress ? (
      <View style={styles.foot}>
        <View style={styles.footPlace}>
          {place === null ? null : (
            <PlaceLine name={place} variant="caption" pinColor={colors.warmup} />
          )}
        </View>
        {onPress ? (
          <View style={styles.open}>
            <AppText variant="caption" color={colors.accent} style={styles.statusText}>
              Ver treino
            </AppText>
            <Icon name="chevron-right" size={14} color={colors.accent} />
          </View>
        ) : null}
      </View>
    ) : null;
  const rail = status === 'live' ? styles.liveRail : status === 'done' ? styles.doneRail : null;

  if (!onPress) {
    return (
      <View testID={testID} style={[styles.card, rail]}>
        {body}
        {foot}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.card, rail, pressed && styles.pressed]}
    >
      {body}
      {foot}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.sm,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    liveRail: { borderLeftWidth: 3, borderLeftColor: colors.live },
    doneRail: { borderLeftWidth: 3, borderLeftColor: colors.up },
    pressed: { backgroundColor: colors.surface2 },
    body: { padding: spacing.lg },
    statusRow: { flexDirection: 'row', marginBottom: 6 },
    // Mockup 138: the name is a step below the screen title (25 against 30 in the mockup).
    name: { fontSize: 29, lineHeight: 33 },
    statusTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: radius.sm,
      borderWidth: 1,
    },
    liveTag: { backgroundColor: colors.liveSurface, borderColor: colors.liveLine },
    doneTag: { backgroundColor: colors.upSurface, borderColor: colors.upSurface },
    notDoneTag: { backgroundColor: colors.accentTile, borderColor: colors.accentTile },
    statusText: { fontFamily: fontFamilies.semiBold },
    variation: { marginTop: 2, fontFamily: fontFamilies.semiBold },
    foot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    footPlace: { flex: 1, minWidth: 0 },
    open: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
    statBox: {
      flex: 1,
      paddingHorizontal: 11,
      paddingVertical: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      gap: 6,
    },
    statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statIcon: {
      width: 24,
      height: 24,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statValue: { fontFamily: fontFamilies.semiBold },
    splitBar: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      overflow: 'hidden',
    },
    splitHalf: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },
    splitRangeHalf: { flex: 1.25 },
    splitDuration: { fontFamily: fontFamilies.semiBold },
    splitDivider: { width: 1, height: 22, backgroundColor: colors.line1 },
    action: { marginTop: spacing.lg },
  });
