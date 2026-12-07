import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
// The scroll view of gesture handler: the gesture list this row sits in would otherwise take the
// touches from a core one (see the comment on the row).
import { ScrollView } from 'react-native-gesture-handler';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { useRevealSelectedTab } from '@/ui/useRevealSelectedTab';

type Props = {
  /** The label of each variation, as `draftVariationLabels` gives them. */
  labels: string[];
  selected: number;
  onSelect: (index: number) => void;
  onDuplicate: () => void;
  onRemove: (index: number) => void;
};

/**
 * One tab per variation, in a single row that scrolls sideways, with a plus at the end that
 * duplicates the selected one. The row sits in the header of a gesture-handler list, whose
 * gestures own the touches of everything below them that is not a gesture-handler component: the
 * row is one, so its own scrolling wins a sideways drag.
 */
export function VariationTabs({ labels, selected, onSelect, onDuplicate, onRemove }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [removing, setRemoving] = useState<number | null>(null);
  // A routine without a name yet, or a name that was emptied, leaves the label blank.
  const label = (index: number) => labels[index]?.trim() || `Variação ${index + 1}`;
  const count = labels.length;
  const { scrollRef, onLayout: onScrollLayout, tabOnLayout } = useRevealSelectedTab(selected);

  return (
    <>
      <ScrollView
        ref={scrollRef}
        onLayout={onScrollLayout}
        testID="variation-tabs"
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.row}
      >
        {labels.map((_, index) => {
          const on = index === selected;
          return (
            <Pressable
              key={index}
              onLayout={tabOnLayout(index)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => onSelect(index)}
              // The last variation cannot be removed: a routine needs at least one.
              onLongPress={count > 1 ? () => setRemoving(index) : undefined}
              style={[styles.tab, on && styles.selected]}
            >
              <AppText
                variant="body"
                color={on ? colors.accent : colors.textSecondary}
                style={on && styles.textSelected}
              >
                {label(index)}
              </AppText>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Duplicar variação"
          onPress={onDuplicate}
          style={styles.plus}
        >
          <Icon name="plus" size={17} color={colors.accent} />
        </Pressable>
      </ScrollView>
      <ConfirmDialog
        visible={removing !== null}
        title={`Remover a variação ${removing === null ? '' : label(removing)}?`}
        message="Os exercícios dela saem da ficha quando você salvar."
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        danger
        onConfirm={() => {
          if (removing !== null) onRemove(removing);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    // 48 dp, the smallest touch (validation point F: the variation tabs grow 4 dp).
    tab: {
      minWidth: 48,
      minHeight: 48,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selected: { backgroundColor: colors.accentTile, borderColor: colors.accent },
    textSelected: { fontFamily: fontFamilies.semiBold },
    plus: {
      width: 48,
      height: 48,
      borderRadius: radius.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
