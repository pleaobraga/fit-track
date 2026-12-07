import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import type { PadKey, PadMode } from './numberPadInput';

type Props = {
  mode: PadMode;
  canConfirm: boolean;
  onKey: (key: PadKey) => void;
  onConfirm: () => void;
};

/** 48 dp, the smallest touch (validation point F: the keys grow 2 dp). */
const KEY_HEIGHT = 48;
const GAP = 6;
const DIGIT_ROWS: PadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

type KeyButtonProps = {
  label: string;
  onPress: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

function KeyButton({ label, onPress, children, style }: KeyButtonProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.key, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

type DigitKeyProps = { digit: PadKey; onKey: Props['onKey']; style?: StyleProp<ViewStyle> };

function DigitKey({ digit, onKey, style }: DigitKeyProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <KeyButton label={digit} onPress={() => onKey(digit)} style={style}>
      <AppText variant="body" style={styles.keyText}>
        {digit}
      </AppText>
    </KeyButton>
  );
}

/**
 * The keys of the number pad: digits, a comma for a load, backspace and OK. The number being typed
 * is drawn by the edit screen (`ValueEditScreen`), not here.
 */
export function NumberPad({ mode, canConfirm, onKey, onConfirm }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.pad}>
      <View style={styles.digits}>
        {DIGIT_ROWS.map((row) => (
          <View key={row.join('')} style={styles.row}>
            {row.map((digit) => (
              <DigitKey key={digit} digit={digit} onKey={onKey} style={styles.flex} />
            ))}
          </View>
        ))}
        <View style={styles.row}>
          <DigitKey digit="0" onKey={onKey} style={styles.flex} />
        </View>
      </View>
      <View style={styles.side}>
        <KeyButton label="Apagar" onPress={() => onKey('backspace')}>
          <Icon name="backspace" size={20} />
        </KeyButton>
        {mode === 'load' ? (
          <KeyButton label="Vírgula" onPress={() => onKey(',')}>
            <AppText variant="body" style={styles.keyText}>
              ,
            </AppText>
          </KeyButton>
        ) : (
          <View style={styles.blank} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="OK"
          accessibilityState={{ disabled: !canConfirm }}
          disabled={!canConfirm}
          onPress={onConfirm}
          style={({ pressed }) => [
            styles.ok,
            !canConfirm && styles.disabled,
            pressed && styles.okPressed,
          ]}
        >
          <AppText variant="heading" color={colors.onAccent} style={styles.okText}>
            OK
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    pad: {
      flexDirection: 'row',
      gap: GAP,
      backgroundColor: colors.surface0,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      paddingHorizontal: spacing.sm,
      paddingTop: 10,
      paddingBottom: spacing.lg,
    },
    digits: { flex: 3, gap: GAP },
    row: { flexDirection: 'row', gap: GAP },
    flex: { flex: 1 },
    side: { flex: 1, gap: GAP },
    key: {
      height: KEY_HEIGHT,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    blank: { height: KEY_HEIGHT },
    pressed: { backgroundColor: colors.surface3 },
    keyText: { fontSize: 19, lineHeight: 24 },
    ok: {
      flex: 1,
      borderRadius: radius.sm,
      backgroundColor: colors.accentFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    okText: { fontFamily: fontFamilies.semiBold, fontSize: 16 },
    okPressed: { opacity: 0.85 },
    disabled: { opacity: 0.4 },
  });
