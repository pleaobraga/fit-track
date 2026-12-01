import { Pressable, StyleSheet, View } from 'react-native';

import type { SetKind } from '@/domain/workouts/types';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Menu } from '@/ui/Menu';
import { Segmented } from '@/ui/Segmented';

import type { PadMode } from './numberPadInput';
import type { LogSet } from './useLogSet';
import { ValueStepper } from './ValueStepper';

const KIND_OPTIONS: { value: SetKind; label: string }[] = [
  { value: 'warmup', label: 'Aquecimento' },
  { value: 'work', label: 'Trabalho' },
];

function kindColor(kind: SetKind): string {
  return kind === 'warmup' ? colors.warmup : colors.accent;
}

type Props = {
  logSet: LogSet;
  stepGrams: number;
  /** The field the number pad is open for, with what has been typed so far. */
  editing: { field: PadMode; text: string } | null;
  onPressValue: (field: PadMode) => void;
};

/** The set of the turn: its number and kind, the load and the reps, and the button that saves them. */
export function SetCard({ logSet, stepGrams, editing, onPressValue }: Props) {
  const { kind, mode, menu } = logSet;
  const color = kindColor(kind);
  const menuItems =
    menu === 'uncomplete'
      ? [{ label: 'Desfazer série', icon: 'undo' as const, onPress: logSet.uncomplete }]
      : menu === 'remove'
        ? [
            {
              label: 'Remover série',
              icon: 'trash' as const,
              onPress: logSet.remove,
              danger: true,
            },
          ]
        : [];

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <AppText variant="heading" color={color} style={styles.title}>
          {`${logSet.ordinal}ª série`}
        </AppText>
        <View style={styles.kind}>
          <Segmented
            options={KIND_OPTIONS}
            value={kind}
            onChange={logSet.setKind}
            selectedColor={color}
          />
        </View>
        {menuItems.length > 0 ? <Menu items={menuItems} /> : null}
      </View>

      {mode === 'record' && logSet.note !== null ? (
        <AppText variant="caption" color={colors.textSecondary} style={styles.note}>
          {logSet.note}
        </AppText>
      ) : null}

      <View style={styles.fields}>
        <ValueStepper
          mode="load"
          value={logSet.loadGrams}
          stepGrams={stepGrams}
          editingText={editing?.field === 'load' ? editing.text : null}
          onChange={logSet.setLoad}
          onPressValue={() => onPressValue('load')}
        />
        <ValueStepper
          mode="reps"
          value={logSet.reps}
          stepGrams={stepGrams}
          editingText={editing?.field === 'reps' ? editing.text : null}
          onChange={logSet.setReps}
          onPressValue={() => onPressValue('reps')}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !logSet.canConfirm }}
        disabled={!logSet.canConfirm}
        onPress={logSet.confirm}
        style={({ pressed }) => [
          styles.confirm,
          { backgroundColor: color },
          pressed && styles.pressed,
          !logSet.canConfirm && styles.disabled,
        ]}
      >
        <AppText variant="heading" color={colors.background}>
          {mode === 'correct' ? 'Salvar correção' : 'Concluir série'}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface1,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { fontFamily: fontFamilies.semiBold },
  kind: { flex: 1 },
  note: { textAlign: 'center' },
  fields: { gap: spacing.sm },
  confirm: {
    minHeight: 50,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
});
