import { useContext, useState, type ReactElement } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import type { ExerciseSetsOffer } from '@/db/repositories/routineSets';
import { changedSetLines, offerLine, SAVE_SETS_TEXT } from '@/domain/routines/saveSets';
import { describeSets } from '@/domain/routines/validate';
import { techniqueNames } from '@/domain/techniques/text';
import type { TitleParts } from '@/domain/workouts/titles';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { RoutineTitle } from '@/ui/RoutineTitle';
import { ToastLayer } from '@/ui/toast/ToastProvider';

import { SetCounts } from './SetCounts';
import { SetsTable } from './SetsTable';

export type SaveTarget = 'routine' | 'place';

type Props = {
  visible: boolean;
  item: ExerciseSetsOffer;
  /** The routine of the workout, with its variation tag. */
  routine: TitleParts;
  /** The workout's place; null for "sem local". */
  placeName: string | null;
  onSave: (target: SaveTarget) => void;
  /** "Agora não", the backdrop and the phone's back button. */
  onClose: () => void;
};

/** One line of the comparison box: the label on the left and the counts. */
function CompareRow({
  label,
  text,
  suffix,
  technique,
  change,
  divided = false,
}: {
  label: string;
  text: string;
  suffix?: string;
  /** " · rest-pause" after the sets, in the work colour (mockup 238). */
  technique?: string;
  /** Under the count, in the work colour: the set that changed (mockup 250 · Tela 2). */
  change?: string;
  divided?: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${text}${change ? `, ${change}` : technique ? `, ${technique}` : ''}${suffix === undefined ? '' : `, ${suffix}`}`}
      style={[styles.compareRow, divided && styles.compareDivided]}
    >
      <AppText variant="label" color={colors.textMuted} style={styles.compareLabel}>
        {label}
      </AppText>
      <View style={styles.compareValue}>
        <AppText variant="label">
          <SetCounts text={text} variant="label" />
          {technique && !change ? (
            <AppText variant="label" color={colors.workSet}>{` · ${technique}`}</AppText>
          ) : null}
          {suffix === undefined ? null : (
            <AppText variant="label" color={colors.textMuted}>{` · ${suffix}`}</AppText>
          )}
        </AppText>
        {change ? (
          <AppText variant="label" color={colors.workSet}>
            {change}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

/** A choice of "Onde salvar", drawn as the radio rows of mockup 212 · Tela 5. */
function PlaceChoice({
  title,
  line,
  selected,
  onPress,
}: {
  title: string;
  line: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${title}, ${line}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
      ]}
    >
      <View style={[styles.dot, selected && styles.dotSelected]}>
        {selected ? <View style={styles.dotInner} /> : null}
      </View>
      <View style={styles.choiceText}>
        <AppText variant="label" style={styles.choiceTitle}>
          {title}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {line}
        </AppText>
      </View>
    </Pressable>
  );
}

/**
 * "Atualizar as séries da ficha?" / "Atualizar as cargas da ficha?" (mockups 212 · Telas 4 and 5, 214,
 * 216 · Tela 4): the exercise and its routine, what the routine has against today (no dumbbells), the
 * table of the sets, what happens next, "Onde salvar" at a place when the exercise is in the routine, and
 * "Agora não" / "✓ Salvar". Without the choice, a workout at a place saves at the place (the exercise is
 * only in the place's list) and one without place saves in the routine.
 */
export function SaveSetsSheet({
  visible,
  item,
  routine,
  placeName,
  onSave,
  onClose,
}: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const [target, setTarget] = useState<SaveTarget>('routine');
  const { offer } = item;
  const line = offerLine(offer);
  const plannedNames = techniqueNames(offer.planned.map((set) => set.technique ?? null));
  const nextNames = techniqueNames(offer.next.map((set) => set.technique ?? null));
  // The two lines would read the same: each says the set that changed (mockup 250 · Tela 2).
  const changed = changedSetLines(offer.planned, offer.next);
  const sameLines =
    line.kind === 'sets' && line.planned === line.next && plannedNames === nextNames;
  const chosen: SaveTarget = item.canChoosePlace
    ? target
    : placeName === null
      ? 'routine'
      : 'place';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={[styles.sheet, { paddingBottom: spacing.lg + bottomInset }]}>
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.body}
        >
          <AppText variant="heading" style={styles.title}>
            {SAVE_SETS_TEXT.title[offer.kind]}
          </AppText>
          <View style={styles.subtitle}>
            <AppText variant="label" color={colors.textMuted} numberOfLines={2}>
              {item.exerciseName}
            </AppText>
            <RoutineTitle
              parts={routine}
              variant="caption"
              color={colors.textMuted}
              numberOfLines={1}
              style={styles.routine}
            />
          </View>

          <View style={styles.compare}>
            {line.kind === 'sets' ? (
              <>
                <CompareRow
                  label="Na ficha"
                  text={line.planned}
                  technique={plannedNames}
                  change={sameLines ? changed?.planned : undefined}
                />
                <CompareRow
                  label="Hoje"
                  text={line.next}
                  technique={nextNames}
                  change={sameLines ? changed?.next : undefined}
                  divided
                />
              </>
            ) : (
              <CompareRow label="Séries" text={describe(offer)} suffix="iguais à ficha" />
            )}
          </View>

          <SetsTable offer={offer} />

          <AppText variant="body" color={colors.textSecondary} style={styles.sentence}>
            {SAVE_SETS_TEXT.sentence[offer.kind]}
          </AppText>

          {item.canChoosePlace && placeName !== null ? (
            <>
              <AppText variant="caption" color={colors.textMuted} style={styles.choicesLabel}>
                ONDE SALVAR
              </AppText>
              <PlaceChoice
                title="Ficha padrão"
                line="vale em todos os locais que seguem a ficha"
                selected={target === 'routine'}
                onPress={() => setTarget('routine')}
              />
              <PlaceChoice
                title={`Só em ${placeName}`}
                line="a ficha padrão fica igual"
                selected={target === 'place'}
                onPress={() => setTarget('place')}
              />
            </>
          ) : null}
        </ScrollView>
        <View style={styles.buttons}>
          <View style={styles.button}>
            <Button label="Agora não" variant="tonal" onPress={onClose} />
          </View>
          <View style={styles.button}>
            <Button label="Salvar" variant="primary" icon="check" onPress={() => onSave(chosen)} />
          </View>
        </View>
      </View>
      <ToastLayer />
    </Modal>
  );
}

/** The sets of an offer whose kinds stay: "1 aquec. + 2 trab.". */
function describe(offer: ExerciseSetsOffer['offer']): string {
  return describeSets(offer.planned);
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '92%',
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    body: { paddingHorizontal: spacing.xl },
    title: { fontSize: 18, lineHeight: 24 },
    // The exercise, then the routine on the line below, with no "·" between (mockup 250).
    subtitle: {
      alignItems: 'flex-start',
      marginTop: 2,
      marginBottom: spacing.md,
    },
    routine: { flexShrink: 1 },
    compare: {
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    compareRow: { flexDirection: 'row', alignItems: 'center', minHeight: 36, gap: 10 },
    compareDivided: { borderTopWidth: 1, borderTopColor: colors.line1 },
    compareLabel: { width: 58 },
    compareValue: { flex: 1 },
    sentence: { marginTop: spacing.md },
    choicesLabel: {
      marginTop: spacing.md,
      marginBottom: 6,
      letterSpacing: 0.6,
      fontFamily: fontFamilies.medium,
    },
    choice: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      marginBottom: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    choiceSelected: { borderColor: colors.accent, backgroundColor: colors.accentTile },
    choicePressed: { backgroundColor: colors.surface2 },
    dot: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: colors.textMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotSelected: { borderColor: colors.accent },
    dotInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
    choiceText: { flex: 1 },
    choiceTitle: { fontFamily: fontFamilies.semiBold },
    buttons: {
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.md,
      paddingHorizontal: spacing.xl,
    },
    button: { flex: 1 },
  });
