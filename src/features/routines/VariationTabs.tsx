import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { variationLabel } from '@/domain/routines/recurrence';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';

type Props = {
  routineName: string;
  count: number;
  selected: number;
  onSelect: (index: number) => void;
  onDuplicate: () => void;
  onRemove: (index: number) => void;
};

/** "A1", "A2", ... for the variations, with a plus that duplicates the selected one. */
export function VariationTabs({
  routineName,
  count,
  selected,
  onSelect,
  onDuplicate,
  onRemove,
}: Props) {
  const [removing, setRemoving] = useState<number | null>(null);
  // A routine without a name yet has no label to build from.
  const label = (index: number) =>
    variationLabel(routineName, index, count, null).trim() || `Variação ${index + 1}`;

  return (
    <View style={styles.row}>
      {Array.from({ length: count }, (_, index) => {
        const on = index === selected;
        return (
          <Pressable
            key={index}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(index)}
            // The last variation cannot be removed: a routine needs at least one.
            onLongPress={count > 1 ? () => setRemoving(index) : undefined}
            style={[styles.tab, on && styles.selected]}
          >
            <AppText
              variant="body"
              color={on ? colors.text : colors.textSecondary}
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
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tab: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.surface3 },
  textSelected: { fontFamily: fontFamilies.semiBold },
  plus: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
