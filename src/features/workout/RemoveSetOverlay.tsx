import { Modal, Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import type { ColorPalette } from '@/theme/tokens';
import { Icon } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';

import type { PlateAnchor } from './PlateBar';

const SIZE = 26;
const RING = 3;
// The X sits on the top right corner of the plate: 12 above its top, 14 before its right edge.
const ABOVE = 12;
const BEFORE_RIGHT_EDGE = 14;

type Props = {
  /** Where the held plate is in the window; null until it is measured. */
  anchor: PlateAnchor | null;
  /** The plate's label ("Trab. 3"): the X says "Remover Trab. 3". */
  label: string;
  onRemove: () => void;
  onCancel: () => void;
};

/**
 * What a held plate shows: a red X at its corner. The X removes the set; a press anywhere else, or
 * the back button, cancels. The plate itself is drawn by the bar underneath. Until the plate has
 * been measured there is no X at all: an X that cannot be seen must not be pressable.
 */
export function RemoveSetOverlay({ anchor, label, onRemove, onCancel }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Modal
      testID="remove-set-modal"
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cancelar remoção"
        onPress={onCancel}
        style={StyleSheet.absoluteFill}
      />
      {anchor === null ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remover ${label}`}
          hitSlop={9}
          onPress={onRemove}
          style={[
            styles.badge,
            { left: anchor.x + anchor.width - BEFORE_RIGHT_EDGE, top: anchor.y - ABOVE },
          ]}
        >
          <Icon name="close" size={15} color={colors.background} testID="remove-set-icon" />
        </Pressable>
      )}
      <ToastLayer />
    </Modal>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    badge: {
      position: 'absolute',
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      backgroundColor: colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
      // The ring of the screen's own colour, outside the circle like the mockup's.
      boxShadow: `0 0 0 ${RING}px ${colors.background}`,
    },
  });
