import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatWorkNumber } from '@/domain/analysis/work';
import type { ExerciseChange, GroupChange, WorkoutChanges } from '@/domain/analysis/workoutChanges';
import { formatIsoDayMonth } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { DiffValue } from './DiffValue';

type Props = {
  /** Null when there is no previous time to compare with: only the way to the evolution is left. */
  changes: WorkoutChanges | null;
  routineName: string;
  onOpenExercise: (exerciseId: string) => void;
  onOpenGroup: (groupName: string) => void;
  onOpenRoutine: () => void;
};

function ExerciseRow({
  item,
  divided,
  onPress,
}: {
  item: ExerciseChange;
  divided: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.spoken}
      onPress={onPress}
      style={({ pressed }) => [styles.row, divided && styles.divided, pressed && styles.pressed]}
    >
      <View style={styles.rowText}>
        <AppText variant="body" numberOfLines={1} style={styles.name}>
          {item.name}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.reason}>
          {item.reason.map((part, index) => (
            <Text
              key={part.text}
              style={part.strong ? { color: colors.textSecondary, ...styles.strong } : undefined}
            >
              {index > 0 ? ` · ${part.text}` : part.text}
            </Text>
          ))}
        </AppText>
      </View>
      {item.diff === null ? (
        <AppText variant="body" color={colors.textMuted} style={styles.dash}>
          –
        </AppText>
      ) : (
        <DiffValue diff={item.diff} size="medium" />
      )}
      <Icon name="chevron-right" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

function GroupCard({
  group,
  onOpenGroup,
  onOpenExercise,
}: {
  group: GroupChange;
  onOpenGroup: () => void;
  onOpenExercise: (exerciseId: string) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const totals = group.timedOnly
    ? 'por tempo, fora do trabalho'
    : `${formatWorkNumber(group.before)} → ${formatWorkNumber(group.after)} kg`;
  return (
    <View style={styles.card}>
      <Pressable
        testID={`changes-group-${group.groupName}`}
        accessibilityRole="button"
        accessibilityLabel={
          group.timedOnly
            ? `${group.groupName}, ${totals}`
            : `${group.groupName}, ${totals}, ${group.diff.spoken}`
        }
        onPress={onOpenGroup}
        style={({ pressed }) => [styles.groupHead, pressed && styles.headPressed]}
      >
        {/* The tag pins itself to the top of its row; its box puts it in the middle. */}
        <View testID="group-tag-box" style={styles.tagBox}>
          <Tag label={group.groupName} />
        </View>
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1} style={styles.totals}>
          {totals}
        </AppText>
        {group.timedOnly ? null : <DiffValue diff={group.diff} size="medium" />}
        <Icon name="chevron-right" size={16} color={colors.textMuted} />
      </Pressable>
      <View style={styles.rows}>
        {group.exercises.map((item, index) => (
          <ExerciseRow
            key={item.exerciseId}
            item={item}
            divided={index > 0}
            onPress={() => onOpenExercise(item.exerciseId)}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * What changed since the previous time of the variation (mockup 195, option 2): one card per muscle
 * group, the biggest difference first, its header ("Costas 4.490 → 4.405 kg ▼ 85 kg") opening the
 * analysis of the group, and inside it the exercises with the reason of their difference, each
 * opening its evolution. The differences are the app's triangle, without + or −. The last card leads
 * to the evolution of the routine.
 */
export function ChangesSection({
  changes,
  routineName,
  onOpenExercise,
  onOpenGroup,
  onOpenRoutine,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const link = `Ver a evolução da ${routineName}`;
  return (
    <View>
      {changes === null ? null : (
        <>
          <View style={styles.head}>
            <AppText variant="caption" color={colors.textMuted} style={styles.section}>
              {`COMPARADO COM ${formatIsoDayMonth(changes.previousDate)}`}
            </AppText>
            <View testID="changes-total">
              <DiffValue diff={changes.total} />
            </View>
          </View>
          {changes.groups.map((group) => (
            <GroupCard
              key={group.groupName}
              group={group}
              onOpenGroup={() => onOpenGroup(group.groupName)}
              onOpenExercise={onOpenExercise}
            />
          ))}
        </>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={link}
        onPress={onOpenRoutine}
        style={({ pressed }) => [
          styles.card,
          styles.link,
          changes === null && styles.linkAlone,
          pressed && styles.headPressed,
        ]}
      >
        <View style={styles.linkLeft}>
          <Icon name="chart-line" size={16} color={colors.accent} />
          <AppText variant="label" color={colors.accent} numberOfLines={2} style={styles.linkText}>
            {link}
          </AppText>
        </View>
        <Icon name="chevron-right" size={17} color={colors.accent} />
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
      marginHorizontal: 2,
    },
    section: {
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      fontFamily: fontFamilies.semiBold,
    },
    card: {
      marginTop: 10,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    groupHead: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: 13,
      backgroundColor: colors.surface0,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    headPressed: { backgroundColor: colors.surface2 },
    // A long group gives way and is cut with "…"; the totals, the difference and the chevron
    // stay whole (mockup 221).
    tagBox: { alignSelf: 'center', flexShrink: 1, minWidth: 0 },
    totals: { flexGrow: 1, flexShrink: 0 },
    rows: { paddingHorizontal: 13 },
    row: {
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 9,
    },
    divided: { borderTopWidth: 1, borderTopColor: colors.line1 },
    pressed: { opacity: 0.7 },
    rowText: { flex: 1, minWidth: 0, gap: 2 },
    name: { fontFamily: fontFamilies.medium, fontSize: 15, lineHeight: 21 },
    reason: { fontSize: 12.5, lineHeight: 17 },
    strong: { fontFamily: fontFamilies.medium },
    dash: { fontFamily: fontFamilies.semiBold },
    link: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      backgroundColor: colors.surface0,
    },
    linkAlone: { marginTop: spacing.lg },
    linkLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    linkText: { flexShrink: 1, fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 20 },
  });
