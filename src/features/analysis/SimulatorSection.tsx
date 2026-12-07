import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { useDb } from '@/db/DbProvider';
import { getLastRepsSession } from '@/db/repositories/analysisQueries';
import { getExercise, listExercises } from '@/db/repositories/exercises';
import {
  combinationLetter,
  combinationWork,
  describeDifference,
  fromLastSession,
  MAX_COMBINATIONS,
  MIN_COMBINATIONS,
  shownBarFraction,
  type Combination,
} from '@/domain/analysis/simulator';
import { formatWork } from '@/domain/analysis/work';
import { formatIsoDayMonth } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import { reportError } from '@/errors/reportError';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { useToast } from '@/ui/toast/useToast';

import { usePickerResult } from '../exercises/pickerResult';
import { NumberPad } from '../workout/NumberPad';
import { pressKey, type PadKey, type PadMode } from '../workout/numberPadInput';
import { CombinationCard } from './CombinationCard';
import { parseSimulatorValue, useSimulator, type SimulatorField } from './useSimulator';

const SCREEN = 'Análises';
const PICKER_TITLE = 'Escolher exercício';
const TIMED_NOTE = 'medido por tempo';
const NEVER_DONE = 'Este exercício ainda não foi feito.';
/** More than this many combinations and the cards are drawn smaller (mockup 15, frame 2). */
const CARDS_BEFORE_TIGHT = MIN_COMBINATIONS;
/** A card scrolled to under the top of the list leaves its own margin visible above it. */
const SCROLL_MARGIN = 8;

/** The number pad open for one field of one combination, with what is typed and the first key's rule. */
type Pad = { index: number; field: SimulatorField; text: string; fresh: boolean };

function padMode(field: SimulatorField): PadMode {
  return field === 'loadGrams' ? 'load' : 'reps';
}

function padText(field: SimulatorField, combination: Combination): string {
  return field === 'loadGrams' ? formatLoad(combination.loadGrams) : String(combination[field]);
}

/**
 * The "Simulador" section of the analyses: two to six combinations of sets × repetitions × load,
 * the work each generates, and the difference between the biggest and the smallest. The numbers
 * are typed on the number pad of the set screen; "Usar a última sessão de um exercício" fills
 * combination A. Nothing here is saved: the combinations only last while the app is open.
 */
export function SimulatorSection() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const db = useDb();
  const toast = useToast();
  const { items, update, add, remove, fill } = useSimulator();
  const [pad, setPad] = useState<Pad | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const cardTops = useRef<number[]>([]);

  const picker = usePickerResult((ids) => {
    const [exerciseId] = ids;
    if (exerciseId === undefined) return;
    try {
      // The exercise is read first: its type now is the one the numbers come in.
      const exercise = getExercise(db, exerciseId);
      const session = getLastRepsSession(db, exerciseId);
      const combination =
        session === null || exercise === null
          ? null
          : fromLastSession(session.sets, exercise.loadType);
      if (session === null || combination === null || exercise === null) {
        toast.warn({ message: NEVER_DONE });
        return;
      }
      fill(0, combination, `${exercise.name}, ${formatIsoDayMonth(session.date)}`);
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'carregar última sessão' });
    }
  });

  const padOpen = pad !== null;
  useFocusEffect(
    useCallback(() => {
      if (!padOpen) return undefined;
      // The hardware back button closes the pad without writing the number.
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setPad(null);
        return true;
      });
      return () => subscription.remove();
    }, [padOpen]),
  );

  // The pad takes the bottom of the section: the card being typed in is brought to the top.
  const padIndex = pad?.index;
  useEffect(() => {
    const top = padIndex === undefined ? undefined : cardTops.current[padIndex];
    if (top !== undefined) scroll.current?.scrollTo({ y: Math.max(0, top - SCROLL_MARGIN) });
  }, [padIndex]);

  const padValue = pad ? parseSimulatorValue(pad.field, pad.text) : null;

  const openPad = (index: number, field: SimulatorField) => {
    // Moving to another number takes what was typed on the open one, as OK would; text that is
    // not a valid number leaves that field as it was.
    const taken = pad && padValue !== null ? { [pad.field]: padValue } : null;
    if (pad && taken) update(pad.index, taken);
    const current = items[index];
    if (current === undefined) return;
    // `items` is the list as rendered, before the number just taken: the same card shows it.
    const combination = pad && taken && pad.index === index ? { ...current, ...taken } : current;
    setPad({ index, field, text: padText(field, combination), fresh: true });
  };
  const pressPadKey = (key: PadKey) =>
    setPad((open) =>
      open
        ? { ...open, text: pressKey(open.text, key, padMode(open.field), open.fresh), fresh: false }
        : open,
    );
  const confirmPad = () => {
    if (!pad || padValue === null) return;
    update(pad.index, { [pad.field]: padValue });
    setPad(null);
  };

  const openPicker = () => {
    let timed: string[];
    try {
      // A timed exercise has no work to simulate: it is shown in the picker, but cannot be chosen.
      timed = listExercises(db)
        .filter((exercise) => exercise.measure === 'time')
        .map((exercise) => exercise.id);
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'carregar exercícios' });
      return;
    }
    // What was typed is taken, as OK would; text that is not a valid number leaves the field as it was.
    if (pad && padValue !== null) update(pad.index, { [pad.field]: padValue });
    setPad(null);
    picker.open({
      mode: 'single',
      exclude: timed,
      title: PICKER_TITLE,
      excludedNote: TIMED_NOTE,
    });
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        ref={scroll}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      >
        <AppText variant="caption" color={colors.textMuted} style={styles.hint}>
          Compare combinações de séries, repetições e carga pelo trabalho.
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Usar a última sessão de um exercício"
          onPress={openPicker}
          style={({ pressed }) => [styles.useLast, pressed && styles.useLastPressed]}
        >
          <View style={styles.useLastLeft}>
            <View style={[styles.useLastIcon, { backgroundColor: colors.accentTile }]}>
              <Icon name="dumbbell" size={15} color={colors.accent} />
            </View>
            <AppText variant="label" color={colors.text} style={styles.useLastText}>
              Usar a última sessão de um exercício
            </AppText>
          </View>
          <Icon name="chevron-right" size={16} color={colors.accent} />
        </Pressable>
        {items.map((item, index) => (
          <CombinationCard
            key={combinationLetter(index)}
            letter={combinationLetter(index)}
            combination={item}
            work={formatWork(combinationWork(item))}
            fraction={shownBarFraction(items, index)}
            source={item.source}
            tight={items.length > CARDS_BEFORE_TIGHT}
            onRemove={
              items.length > MIN_COMBINATIONS
                ? () => {
                    // The pad is open for a position that is about to change.
                    setPad(null);
                    remove(index);
                  }
                : null
            }
            editing={pad?.index === index ? { field: pad.field, text: pad.text } : null}
            onPressField={(field) => openPad(index, field)}
            onLayoutY={(y) => {
              cardTops.current[index] = y;
            }}
          />
        ))}
        <View style={styles.verdict}>
          <Icon name="bolt" size={16} color={colors.accent} />
          <AppText variant="body" style={styles.verdictText}>
            {describeDifference(items)}
          </AppText>
        </View>
        {items.length < MAX_COMBINATIONS ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adicionar combinação"
            onPress={add}
            style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
          >
            <Icon name="plus" size={17} color={colors.accent} />
            <AppText variant="label" color={colors.accent}>
              Adicionar combinação
            </AppText>
          </Pressable>
        ) : null}
      </ScrollView>
      {pad ? (
        <View style={styles.pad}>
          <NumberPad
            mode={padMode(pad.field)}
            canConfirm={padValue !== null}
            onKey={pressPadKey}
            onConfirm={confirmPad}
          />
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: { flex: 1 },
    list: { flex: 1 },
    listContent: { paddingBottom: spacing.xl },
    hint: { marginTop: 10 },
    useLast: {
      minHeight: 48,
      marginTop: 10,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    useLastPressed: { backgroundColor: colors.surface2 },
    useLastLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    useLastIcon: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    useLastText: { flex: 1, fontFamily: fontFamilies.semiBold },
    verdict: {
      marginTop: 12,
      paddingVertical: 11,
      paddingHorizontal: 12,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.accentTile,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    verdictText: { flex: 1 },
    add: {
      // 48 dp, the smallest touch (validation point F: grows 2 dp).
      minHeight: 48,
      marginTop: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
    },
    addPressed: { opacity: 0.8 },
    // Full width, down to the tab bar: cancels the screen's side padding.
    pad: { marginHorizontal: -spacing.xl },
  });
