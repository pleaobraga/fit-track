import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

import type { FootAction } from './footAction';

/** How long the foot ignores presses after its action changed type: a double tap would land on the new one. */
export const ACTION_CHANGE_GUARD_MS = 500;

/** The clock the guard reads, apart from `Date.now` so a test can move it by itself. */
export const footClock = { now: (): number => Date.now() };

type ButtonProps = {
  action: Exclude<FootAction, { type: 'pad' }>;
  /** The colour of the kind of the set: conclude, save, start and stop. */
  color: string;
  /** For conclude and saveCorrection: `canConfirm`. The others are always enabled. */
  enabled: boolean;
  /** The name under "Próximo exercício". */
  nextName?: string;
  onPress: () => void;
};

type Props = Omit<ButtonProps, 'action'> & {
  /** `pad` draws nothing, but the foot stays mounted so the guard sees the pad close. */
  action: FootAction;
  /**
   * A sheet or a question is open over the foot: its bottom button ("Fechar", "Cancelar") is drawn
   * where the foot is. The foot is still drawn; when this goes from true to false the guard restarts.
   */
  covered?: boolean;
};

const LABELS = {
  conclude: 'Concluir série',
  saveCorrection: 'Salvar correção',
  startStopwatch: 'Iniciar cronômetro',
  stopStopwatch: 'Parar',
  finish: 'Encerrar treino',
  back: 'Voltar',
} as const;

const ICONS = {
  conclude: 'check',
  saveCorrection: 'check',
  startStopwatch: 'play',
  stopStopwatch: 'stop',
  finish: 'finish',
  back: 'back',
} as const satisfies Record<string, IconName>;

/**
 * The foot of the set screen: one full-width button, the next thing to do. The first press after
 * the action changed type is ignored for a moment, since it is most likely the second tap of a
 * double tap on the old action, landing on the new one. That includes the number pad closing: its
 * "OK" shares the bottom of the screen with the foot. So the foot stays mounted, drawing nothing,
 * while the pad is open. The same goes for a screen just opened: the button that opened it (the
 * foot's own "Próximo exercício", "Iniciar treino", "Continuar") sits where this foot appears, so
 * the guard starts at mount. And so does a sheet or a question over the foot closing: the second
 * tap of a double tap on its "Fechar" or "Cancelar" lands on the foot.
 */
export function LogSetFoot({ action, covered = false, onPress, ...rest }: Props) {
  // When the guard last started: the mount, a change of the action's type, or a sheet over the
  // foot closing.
  const [tracked, setTracked] = useState(() => ({
    type: action.type,
    covered,
    changedAt: footClock.now(),
  }));
  if (tracked.type !== action.type || tracked.covered !== covered) {
    const restarts = tracked.type !== action.type || tracked.covered;
    setTracked({
      type: action.type,
      covered,
      changedAt: restarts ? footClock.now() : tracked.changedAt,
    });
  }

  const press = () => {
    if (footClock.now() - tracked.changedAt < ACTION_CHANGE_GUARD_MS) return;
    onPress();
  };

  if (action.type === 'pad') return null;
  return (
    <View testID="log-set-foot" style={styles.foot}>
      <FootButton action={action} onPress={press} {...rest} />
    </View>
  );
}

function FootButton({ action, color, enabled, nextName, onPress: press }: ButtonProps) {
  if (action.type === 'nextExercise') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Próximo exercício, ${nextName ?? ''}`}
        onPress={press}
        style={({ pressed }) => [styles.button, styles.next, pressed && styles.pressed]}
      >
        <AppText variant="heading" color={colors.background} style={styles.label}>
          Próximo exercício ›
        </AppText>
        <AppText
          variant="caption"
          color={colors.background}
          style={styles.nextName}
          numberOfLines={1}
        >
          {nextName}
        </AppText>
      </Pressable>
    );
  }

  const label = LABELS[action.type];
  const icon = ICONS[action.type];
  const filled = action.type !== 'finish' && action.type !== 'back';
  const textColor = filled
    ? colors.background
    : action.type === 'finish'
      ? colors.accent
      : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={press}
      style={({ pressed }) => [
        styles.button,
        styles.row,
        filled && { backgroundColor: color },
        action.type === 'finish' && styles.finish,
        action.type === 'back' && styles.back,
        pressed && styles.pressed,
        !enabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={20} color={textColor} testID={`foot-icon-${icon}`} />
      <AppText variant="heading" color={textColor} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  foot: { paddingTop: spacing.sm },
  button: {
    minHeight: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', gap: 10 },
  next: { backgroundColor: colors.accent, paddingHorizontal: spacing.lg },
  finish: { borderWidth: 1.5, borderColor: colors.accent },
  back: { borderWidth: 1.5, borderColor: colors.line2 },
  label: { fontFamily: fontFamilies.semiBold, fontSize: 18 },
  nextName: { opacity: 0.75 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
});
