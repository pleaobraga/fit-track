import { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type HostInstance,
} from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { ToastLayer } from './toast/ToastProvider';

type MenuItem = {
  label: string;
  icon: IconName;
  onPress: () => void;
  danger?: boolean;
  /** Draws a line above the item. A `danger` item always has one. */
  separated?: boolean;
};

type Props = { items: MenuItem[] };

type Anchor = { right: number; top: number };

export function Menu({ items }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const triggerRef = useRef<HostInstance>(null);
  const { width: windowWidth } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Anchor>({ right: spacing.xl, top: 72 });

  const openMenu = () => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ right: windowWidth - (x + width), top: y + height + spacing.xs });
    });
    setOpen(true);
  };

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <IconButton icon="more-horizontal" onPress={openMenu} accessibilityLabel="Mais opções" />
      </View>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel="Fechar menu"
          accessibilityRole="button"
          onPress={() => setOpen(false)}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.card, { right: anchor.right, top: anchor.top }]}>
          {items.map((item, index) => {
            const color = item.danger ? colors.danger : colors.text;
            return (
              <Pressable
                key={item.label}
                accessibilityRole="menuitem"
                onPress={() => {
                  setOpen(false);
                  item.onPress();
                }}
                style={({ pressed }) => [
                  styles.item,
                  index > 0 && (item.danger || item.separated) && styles.separated,
                  pressed && styles.pressed,
                ]}
              >
                <Icon name={item.icon} size={18} color={color} />
                <AppText variant="body" color={color}>
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <ToastLayer />
      </Modal>
    </>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      position: 'absolute',
      minWidth: 232,
      paddingVertical: spacing.xs,
      borderRadius: radius.xl,
      backgroundColor: colors.surface2,
      elevation: 8,
      shadowColor: colors.background,
    },
    item: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
    },
    separated: { borderTopWidth: 1, borderTopColor: colors.line2 },
    pressed: { backgroundColor: colors.surface3 },
  });
