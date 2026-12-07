import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

const PIN_SIZE = { label: 16, caption: 14 } as const;

/** The pin and the name of a workout's place, on one line (cut with an ellipsis). */
export function PlaceLine({
  name,
  variant = 'label',
  color,
  pinColor,
}: {
  name: string;
  variant?: 'label' | 'caption';
  /** The colour of the pin and the name; absent means the secondary text colour. */
  color?: string;
  /** The colour of the pin alone; absent means turquoise (`warmup`), as on every screen (D32). */
  pinColor?: string;
}): ReactElement {
  const colors = useColors();
  const resolvedColor = color ?? colors.textSecondary;
  return (
    <View style={styles.row} accessibilityLabel={`Local: ${name}`}>
      <Icon
        name="map-pin"
        size={PIN_SIZE[variant]}
        color={pinColor ?? colors.warmup}
        testID="place-pin"
      />
      <AppText variant={variant} color={resolvedColor} numberOfLines={1} style={styles.name}>
        {name}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // `maxWidth` keeps the row inside a parent that wraps its children; the name takes what is left.
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  name: { flexShrink: 1 },
});
