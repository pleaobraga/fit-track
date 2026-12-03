import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';

import { useKeyboardHeight } from './useKeyboardHeight';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  /**
   * For a screen inside the tab bar, which already sits above the system bottom inset: the
   * screen then adds no bottom space of its own, so its content reaches the tab bar. Spacing at
   * the end of a scrolling list belongs in the list's own content.
   */
  inTab?: boolean;
};

const STACK_EDGES: Edge[] = ['top', 'right', 'bottom', 'left'];
const TAB_EDGES: Edge[] = ['top', 'right', 'left'];

export function Screen({ children, scroll = false, inTab = false }: Props) {
  const styles = useThemedStyles(createStyles);
  const keyboardHeight = useKeyboardHeight();
  const keyboardOpen = !inTab && keyboardHeight > 0;
  const content = [
    styles.content,
    inTab && styles.contentInTab,
    // React Native's keyboard height excludes the system navigation bar. The bottom safe-area
    // inset (kept on) covers that bar, so the content ends `spacing.sm` above the keyboard.
    keyboardOpen && { paddingBottom: keyboardHeight + spacing.sm },
  ];
  return (
    <SafeAreaView
      testID="screen-safe-area"
      edges={inTab ? TAB_EDGES : STACK_EDGES}
      style={styles.safe}
    >
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.fill}
          contentContainerStyle={content}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, content]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    fill: { flex: 1 },
    content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
    contentInTab: { paddingBottom: 0 },
  });
