import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { resetPlaceVariation } from '@/db/repositories/placeRoutines';
import { groupsOf } from '@/domain/routines/groups';
import { listChanges, placeNotice } from '@/domain/routines/placeRoutine';
import { techniqueNames } from '@/domain/techniques/text';
import { GroupFrame } from '@/features/groups/GroupFrame';
import { draftVariationLabels } from '@/domain/routines/recurrence';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { useAttempt } from '@/errors/useAttempt';
import { OutlinedAction } from '@/features/routines/OutlinedAction';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { TapText } from '@/ui/fullText/TapToReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { ChipStrip } from '@/ui/ChipStrip';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { NameWithTag } from '@/ui/NameWithTag';
import { TopBar } from '@/ui/TopBar';
import { useToast } from '@/ui/toast/useToast';

import { MachineSettingsSheet } from './MachineSettingsSheet';
import { PlaceField } from './PlaceField';
import { PlacePicker } from './PlacePicker';
import { usePlaceRoutine } from './usePlaceRoutine';
import { useMachineSettings } from './useMachineSettings';

const SCREEN = 'Ficha no local';

/**
 * "Ficha no local" (mockup 202): the routine as it is at a place, as a clean list (names and groups), the
 * place field that changes the place without leaving, the variations, how the place's own list differs
 * from the routine with "Voltar ao padrão", and "Mudar a ficha neste local".
 */
export default function PlaceRoutineScreen(): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const db = useDb();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  const params = useLocalSearchParams<{ id: string; routineId: string }>();
  const routineId = params.routineId;
  const [placeId, setPlaceId] = useState(params.id);
  const { routine, atPlace, placeName, nextIndex, reload } = usePlaceRoutine(
    routineId,
    placeId,
    SCREEN,
  );
  const [chosenVariation, setChosenVariation] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [settingsOf, setSettingsOf] = useState<RoutineExerciseDraft | null>(null);
  const settings = useMachineSettings(settingsOf?.exerciseId ?? null, placeId, SCREEN);

  if (routine === null || atPlace === null) return <Screen>{null}</Screen>;

  const count = routine.variations.length;
  const variation = Math.min(chosenVariation ?? nextIndex, count - 1);
  const labels = draftVariationLabels(routine);
  const label = labels[variation] ?? '';
  const exercises = atPlace.draft.variations[variation]?.exercises ?? [];
  const own = atPlace.own[variation] === true;
  const notice = own
    ? placeNotice(
        listChanges(routine.variations[variation]?.exercises ?? [], exercises, { groups: true }),
      )
    : null;
  const shownPlace = placeName ?? '';

  const reset = () => {
    setAsking(false);
    if (
      attempt('voltar a ficha ao padrão', () =>
        resetPlaceVariation(db, { routineId, placeId, variationIndex: variation }),
      )
    ) {
      reload();
      toast.show({ message: 'Ficha de volta ao padrão' });
    }
  };

  return (
    <Screen>
      <TopBar title="Ficha no local" onBack={() => router.back()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.cardBody}>
            <TapText
              testID="place-routine-name"
              fullText={{ kind: 'routine', parts: { name: routine.name, variation: null } }}
              variant="title"
              numberOfLines={2}
            >
              {routine.name}
            </TapText>
            <PlaceField name={shownPlace} onPress={() => setPicking(true)} />
            {count > 1 ? (
              <ChipStrip
                testID="place-routine-variations"
                choices={labels.map((text, index) => ({ key: String(index), label: text }))}
                value={String(variation)}
                onChange={(key) => setChosenVariation(Number(key))}
              />
            ) : null}
          </View>
          {notice !== null ? (
            <View style={styles.notice}>
              <AppText variant="caption" color={colors.textSecondary} style={styles.noticeText}>
                <AppText variant="caption" color={colors.accent} style={styles.noticeLead}>
                  {`${notice.lead}${notice.rest.startsWith(' neste local:') ? ' neste local:' : ''}`}
                </AppText>
                {notice.rest.startsWith(' neste local:')
                  ? notice.rest.slice(' neste local:'.length)
                  : notice.rest}
              </AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAsking(true)}
                hitSlop={{ top: 2, bottom: 2 }}
                style={({ pressed }) => [styles.reset, pressed && styles.resetPressed]}
              >
                <Icon name="undo" size={16} color={colors.accent} />
                <AppText variant="label" color={colors.accent} style={styles.resetLabel}>
                  Voltar ao padrão
                </AppText>
              </Pressable>
            </View>
          ) : null}
        </View>

        <AppText variant="label" color={colors.textMuted} style={styles.section}>
          {count > 1 ? `EXERCÍCIOS DA VARIAÇÃO ${label.toUpperCase()}` : 'EXERCÍCIOS'}
        </AppText>
        <View testID="place-routine-list" style={styles.list}>
          {/* A group gets its frame inside the list, with no grip and no ⌄ (mockup 249 · Tela 2). */}
          {groupsOf(exercises).map((run) => {
            const rowsOf = (start: number, count: number, first: boolean) =>
              exercises
                .slice(start, start + count)
                .map((exercise, offset) => (
                  <PlaceExerciseRow
                    key={`${exercise.exerciseId}-${start + offset}`}
                    exercise={exercise}
                    index={start + offset}
                    divided={!(first && offset === 0)}
                    onPress={() => setSettingsOf(exercise)}
                  />
                ));
            if (run.key === null) return rowsOf(run.start, run.count, run.start === 0);
            return (
              <View
                key={`group-${run.start}`}
                style={[styles.frameRoom, run.start > 0 && styles.divided]}
              >
                <GroupFrame
                  kind={exercises[run.start]?.group?.kind ?? 'bi_set'}
                  count={run.count}
                  style={styles.frame}
                >
                  <View style={styles.frameList}>{rowsOf(run.start, run.count, true)}</View>
                </GroupFrame>
              </View>
            );
          })}
        </View>
        <View style={styles.change}>
          <OutlinedAction
            label="Mudar a ficha neste local"
            icon="edit"
            borderColor={colors.line1}
            onPress={() => router.push(`/place-routine/${placeId}/${routineId}/${variation}`)}
          />
        </View>
      </ScrollView>

      <PlacePicker
        visible={picking}
        value={placeId}
        screen={SCREEN}
        title="Local"
        subtitle={null}
        withoutPlace={false}
        onChoose={(place) => {
          if (place !== null) setPlaceId(place.id);
        }}
        onClose={() => setPicking(false)}
      />
      <MachineSettingsSheet
        visible={settingsOf !== null}
        exerciseName={settingsOf?.exerciseName ?? ''}
        placeName={shownPlace}
        shown={settings.shown}
        onSave={settings.save}
        onClose={() => setSettingsOf(null)}
      />
      <ConfirmDialog
        visible={asking}
        title="Voltar ao padrão?"
        message={`As mudanças feitas nesta ficha só para ${shownPlace} serão perdidas.`}
        confirmLabel="Voltar ao padrão"
        cancelLabel="Cancelar"
        danger
        onConfirm={reset}
        onCancel={() => setAsking(false)}
      />
    </Screen>
  );
}

/** One exercise of the routine at the place; held, a cut name is shown whole (mockup 223). */
function PlaceExerciseRow({
  exercise,
  index,
  divided,
  onPress,
}: {
  exercise: RoutineExerciseDraft;
  index: number;
  divided: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({
    kind: 'exercise',
    name: exercise.exerciseName,
    group: exercise.groupName,
  });
  const names = techniqueNames(exercise.sets.map((set) => set.technique ?? null));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${exercise.exerciseName}, ${exercise.groupName}`}
      testID={`place-exercise-${index}`}
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.row, divided && styles.divided, pressed && styles.pressed]}
    >
      <View style={styles.title}>
        <NameWithTag
          testID={`place-exercise-title-${index}`}
          tag={exercise.groupName}
          onCutChange={whole.onCutChange}
          style={styles.title}
          renderName={(slot) => (
            <AppText variant="body" style={styles.name} {...slot}>
              {exercise.exerciseName}
            </AppText>
          )}
        />
        {/* The techniques of its sets, in yellow, cut with "…" (mockup 249 · Tela 2). */}
        {names !== '' ? (
          <AppText
            variant="caption"
            color={colors.workSet}
            numberOfLines={1}
            style={styles.techniques}
          >
            {names}
          </AppText>
        ) : null}
      </View>
      <Icon name="chevron-right" size={17} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    content: { paddingTop: spacing.md, paddingBottom: spacing.xl },
    card: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    cardBody: { padding: spacing.md, gap: spacing.md },
    notice: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    noticeText: { fontSize: 13, lineHeight: 19 },
    noticeLead: { fontSize: 13, lineHeight: 19, fontFamily: fontFamilies.semiBold },
    reset: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.sm,
      minHeight: 44,
      paddingRight: spacing.md,
    },
    resetPressed: { opacity: 0.7 },
    resetLabel: { fontFamily: fontFamilies.semiBold },
    section: {
      marginTop: spacing.xl,
      marginBottom: spacing.sm,
      fontSize: 12,
      lineHeight: 17,
      letterSpacing: 0.6,
    },
    list: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 56,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
    },
    divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line1 },
    pressed: { backgroundColor: colors.surface2 },
    title: { flex: 1, minWidth: 0 },
    techniques: { marginTop: 2, fontFamily: fontFamilies.medium },
    frameRoom: { padding: 6 },
    frame: { marginBottom: 0 },
    frameList: {
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    name: { fontFamily: fontFamilies.semiBold },
    change: { marginTop: spacing.md },
  });
