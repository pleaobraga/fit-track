import { useContext, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { GROUP_KINDS, GROUPS, suggestedGroupKind } from '@/domain/techniques/catalog';
import type { GroupKind } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Icon } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';

type Props = {
  visible: boolean;
  /** The exercises that can be ticked, with their place in the list. */
  exercises: readonly { index: number; name: string }[];
  /** Ticked when the sheet opens ("Mudar os exercícios do grupo": the members). */
  checked?: readonly number[];
  /** "Mudar os exercícios do grupo": no names to choose, and "Pronto" takes any number. */
  changing?: boolean;
  onConfirm: (indexes: number[], kind: GroupKind) => void;
  onClose: () => void;
};

/**
 * "Juntar exercícios" (mockup 230, Tela 6): the exercises to tick, the seven names with the one the
 * count suggests marked (until one is chosen), and "Juntar N exercícios", off under two. The list
 * scrolls inside and the button stays.
 */
export function JoinSheet(props: Props) {
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={props.onClose}
    >
      {props.visible ? <Body {...props} /> : null}
      <ToastLayer />
    </Modal>
  );
}

function Body({ exercises, checked = [], changing = false, onConfirm, onClose }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const listMax = useWindowDimensions().height * 0.32;
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set(checked));
  const [chosen, setChosen] = useState<GroupKind | null>(null);
  const kind = chosen ?? suggestedGroupKind(ticked.size);
  const count = ticked.size;
  const toggle = (index: number) =>
    setTicked((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  return (
    <>
      <Pressable
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View testID="join-sheet" style={[styles.sheet, { paddingBottom: spacing.lg + bottomInset }]}>
        <AppText variant="heading" style={styles.title}>
          {changing ? 'Exercícios do grupo' : 'Juntar exercícios'}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={styles.subtitle}>
          Marque dois ou mais. Eles ficam um depois do outro na ficha.
        </AppText>
        <ScrollView
          style={{ maxHeight: listMax }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        >
          {exercises.map((exercise, position) => {
            const on = ticked.has(exercise.index);
            return (
              <Pressable
                key={exercise.index}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={exercise.name}
                onPress={() => toggle(exercise.index)}
                style={[styles.pick, position < exercises.length - 1 && styles.pickLine]}
              >
                <View style={[styles.box, on && styles.boxOn]}>
                  {on ? <Icon name="check" size={14} color={colors.background} /> : null}
                </View>
                <AppText
                  variant="body"
                  color={on ? colors.text : colors.textSecondary}
                  style={[styles.pickText, on && styles.pickTextOn]}
                  numberOfLines={1}
                >
                  {exercise.name}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
        {changing ? null : (
          <>
            <AppText variant="label" color={colors.textMuted} style={styles.kicker}>
              NOME DO GRUPO
            </AppText>
            <View style={styles.names}>
              {GROUP_KINDS.map((item) => (
                <Chip
                  key={item}
                  label={GROUPS[item].name}
                  selected={item === kind}
                  onPress={() => setChosen(item)}
                />
              ))}
            </View>
          </>
        )}
        <View style={styles.done}>
          <Button
            label={
              changing ? 'Pronto' : `Juntar ${count} ${count === 1 ? 'exercício' : 'exercícios'}`
            }
            variant="primary"
            disabled={!changing && count < 2}
            onPress={() => {
              onConfirm(
                [...ticked].sort((a, b) => a - b),
                kind,
              );
              onClose();
            }}
          />
        </View>
      </View>
    </>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    title: { fontSize: 18, lineHeight: 24 },
    subtitle: { marginTop: 2, fontSize: 12.5, lineHeight: 17 },
    list: { paddingTop: 6 },
    pick: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
    pickLine: { borderBottomWidth: 1, borderBottomColor: colors.line1 },
    box: {
      width: 22,
      height: 22,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: colors.line2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxOn: { borderWidth: 0, backgroundColor: colors.accent },
    pickText: { flex: 1, minWidth: 0, fontSize: 15 },
    pickTextOn: { fontFamily: fontFamilies.semiBold },
    kicker: {
      marginTop: 16,
      marginBottom: 8,
      fontFamily: fontFamilies.medium,
      fontSize: 11,
      letterSpacing: 0.6,
    },
    names: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    done: { marginTop: 16 },
  });
