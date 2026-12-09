import { Pressable, StyleSheet, View } from 'react-native';

import { partsLeftOut } from '@/domain/techniques/text';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

import type { FootAction } from './footAction';
import { useFootGuard } from './useFootGuard';

export { ACTION_CHANGE_GUARD_MS, footClock } from './useFootGuard';

type ButtonProps = {
  action: Exclude<FootAction, { type: 'pad' }>;
  /** The colour of the kind of the set: conclude, save, start and stop. */
  color: string;
  /** For conclude and saveCorrection: `canConfirm`. The others are always enabled. */
  enabled: boolean;
  /** The name under "Próximo exercício". */
  nextName?: string;
  /** Inside a group: what comes after this set, a second line in the button (mockup 231). */
  secondLine?: string | null;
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
  skipPause: 'Pular a pausa',
  endSet: 'Encerrar a série',
} as const;

const TYPE_LABELS = { load: 'Digitar a carga', reps: 'Digitar as repetições' } as const;

const ICONS = {
  conclude: 'check',
  saveCorrection: 'check',
  startStopwatch: 'play',
  stopStopwatch: 'stop',
  finish: 'finish',
  back: 'back',
  skipPause: 'chevrons-right',
  endSet: 'check',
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
  const styles = useThemedStyles(createStyles);
  // The guard starts at the mount, when the action's type changes and when a sheet over the foot closes.
  // A new part is a new thing under the finger too: in a drop set, with no pause between parts,
  // the second tap of a double tap would conclude the next part.
  const guarded = useFootGuard(
    action.type === 'concludePart' ? `concludePart-${action.ordinal}` : action.type,
    covered,
  );

  const press = () => {
    if (guarded()) return;
    onPress();
  };

  if (action.type === 'pad') return null;
  return (
    <View testID="log-set-foot" style={styles.foot}>
      <FootButton action={action} onPress={press} {...rest} />
    </View>
  );
}

function FootButton({ action, color, enabled, nextName, secondLine, onPress: press }: ButtonProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (action.type === 'nextExercise') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Próximo exercício, ${nextName ?? ''}`}
        onPress={press}
        style={({ pressed }) => [styles.button, styles.next, pressed && styles.pressed]}
      >
        <AppText variant="heading" color={colors.onAccent} style={styles.label}>
          Próximo exercício ›
        </AppText>
        <AppText
          variant="caption"
          color={colors.onAccent}
          style={styles.nextName}
          numberOfLines={1}
        >
          {nextName}
        </AppText>
      </Pressable>
    );
  }

  // A part says its ordinal ("Concluir 2ª parte"); the last part concludes the set (mockup 224).
  const label =
    action.type === 'concludePart'
      ? action.last
        ? LABELS.conclude
        : `Concluir ${action.ordinal}ª parte`
      : action.type === 'typePart'
        ? TYPE_LABELS[action.field]
        : LABELS[action.type];
  const icon =
    action.type === 'concludePart'
      ? ICONS.conclude
      : action.type === 'typePart'
        ? 'keyboard'
        : ICONS[action.type];
  const filled = action.type !== 'finish' && action.type !== 'back' && action.type !== 'skipPause';
  const fillColor =
    color === colors.workSet
      ? colors.workSetFill
      : color === colors.warmupSet
        ? colors.warmupSetFill
        : color === colors.accent
          ? colors.accentFill
          : color === colors.warmup
            ? colors.warmupFill
            : color;
  const textColor = filled
    ? color === colors.workSet || color === colors.workSetFill
      ? colors.onWorkSet
      : color === colors.warmupSet || color === colors.warmupSetFill
        ? colors.onWarmupSet
        : color === colors.warmup || color === colors.warmupFill
          ? colors.onWarmup
          : colors.onAccent
    : action.type === 'finish'
      ? colors.accent
      : action.type === 'skipPause'
        ? color
        : colors.text;
  // "Pular a pausa" is outlined in the kind's colour, its arrows after the words (mockup 225).
  const iconAfter = action.type === 'skipPause';
  const compact = action.type === 'saveCorrection';
  // "Encerrar a série" says the parts it leaves out (mockup 243), also inside a group.
  const withLine =
    action.type === 'endSet'
      ? partsLeftOut(action.leftOut)
      : secondLine &&
          (action.type === 'conclude' || (action.type === 'concludePart' && action.last))
        ? secondLine
        : null;
  const iconElement = iconAfter ? null : (
    <Icon name={icon} size={compact ? 18 : 20} color={textColor} testID={`foot-icon-${icon}`} />
  );
  const labelElement = (
    <AppText
      variant="heading"
      color={textColor}
      style={[styles.label, compact && styles.labelCompact, withLine !== null && styles.labelTwo]}
    >
      {label}
    </AppText>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={withLine ? `${label}, ${withLine}` : undefined}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={press}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        withLine === null && styles.row,
        filled && { backgroundColor: fillColor },
        action.type === 'finish' && styles.finish,
        action.type === 'back' && styles.back,
        action.type === 'skipPause' && [styles.skip, { borderColor: color }],
        pressed && styles.pressed,
        !enabled && styles.disabled,
      ]}
    >
      {withLine !== null ? (
        <>
          <View style={styles.row}>
            {iconElement}
            {labelElement}
          </View>
          <AppText variant="caption" color={textColor} style={styles.secondLine} numberOfLines={1}>
            {withLine}
          </AppText>
        </>
      ) : (
        <>
          {iconElement}
          {labelElement}
          {iconAfter ? (
            <Icon name={icon} size={19} color={textColor} testID={`foot-icon-${icon}`} />
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    foot: { paddingTop: spacing.sm },
    button: {
      minHeight: 56,
      borderRadius: radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonCompact: { minHeight: 48 },
    row: { flexDirection: 'row', gap: 10 },
    next: { backgroundColor: colors.accentFill, paddingHorizontal: spacing.lg },
    finish: { borderWidth: 1.5, borderColor: colors.accent },
    back: { borderWidth: 1.5, borderColor: colors.line2 },
    skip: { borderWidth: 1.5, backgroundColor: colors.background },
    label: { fontFamily: fontFamilies.semiBold, fontSize: 18 },
    labelCompact: { fontSize: 16 },
    nextName: { opacity: 0.75 },
    labelTwo: { fontSize: 17, lineHeight: 22 },
    secondLine: { fontSize: 12.5, lineHeight: 16, opacity: 0.92, paddingHorizontal: spacing.lg },
    pressed: { opacity: 0.85 },
    disabled: { opacity: 0.4 },
  });
