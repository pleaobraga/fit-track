import { Pressable, StyleSheet, View } from 'react-native';

import type { LastTimeLine } from '@/domain/workouts/lastTimeLine';
import type { SetKind } from '@/domain/workouts/types';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Menu } from '@/ui/Menu';
import { Segmented } from '@/ui/Segmented';

import { LastTimeRow } from './LastTimeRow';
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

/** The number pad open for one field: what is typed, and what its stepper buttons act on. */
export type Editing = {
  field: PadMode;
  text: string;
  /** The number the stepper buttons start from: the typed number, else the field's own. */
  value: number | null;
  /** The last time line with the typed number in place of the field's own. */
  lastTime: LastTimeLine;
  onChange: (value: number) => void;
  /** Whether the card's button can save with the typed number in place. */
  canConfirm: boolean;
  /** What the card's button does while the pad is open: take the typed number, close, save. */
  onConfirm: () => void;
};

type Props = {
  logSet: LogSet;
  stepGrams: number;
  editing: Editing | null;
  onPressValue: (field: PadMode) => void;
};

/** The set of the turn: its number and kind, the load and the reps, and the button that saves them. */
export function SetCard({ logSet, stepGrams, editing, onPressValue }: Props) {
  const { kind, mode, menu } = logSet;
  const canConfirm = editing ? editing.canConfirm : logSet.canConfirm;
  const confirm = editing ? editing.onConfirm : () => logSet.confirm();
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

      <LastTimeRow line={editing ? editing.lastTime : logSet.lastTime} />

      <View style={styles.fields}>
        <ValueStepper
          mode="load"
          value={editing?.field === 'load' ? editing.value : logSet.loadGrams}
          stepGrams={stepGrams}
          editingText={editing?.field === 'load' ? editing.text : null}
          onChange={editing?.field === 'load' ? editing.onChange : logSet.setLoad}
          onPressValue={() => onPressValue('load')}
        />
        <ValueStepper
          mode="reps"
          value={editing?.field === 'reps' ? editing.value : logSet.reps}
          stepGrams={stepGrams}
          editingText={editing?.field === 'reps' ? editing.text : null}
          onChange={editing?.field === 'reps' ? editing.onChange : logSet.setReps}
          onPressValue={() => onPressValue('reps')}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canConfirm }}
        disabled={!canConfirm}
        onPress={confirm}
        style={({ pressed }) => [
          styles.confirm,
          { backgroundColor: color },
          pressed && styles.pressed,
          !canConfirm && styles.disabled,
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
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface1,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { fontFamily: fontFamilies.semiBold },
  kind: { flex: 1 },
  fields: { gap: spacing.xl },
  confirm: {
    minHeight: 54,
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
});
