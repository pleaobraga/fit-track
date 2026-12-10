import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = {
  label: string;
  icon: IconName;
  iconColor: string;
  value: string;
  unit?: string;
  /** Under the number: a difference, a count, a word. */
  note?: ReactNode;
  /** The big number of a section (28 pt) or of a tile (22 pt), as drawn. */
  size?: 'large' | 'small';
  /** Beside the number, after the unit: "hoje", the score's word. */
  after?: string;
  testID?: string;
};

/**
 * The number block of the Saúde tab: the label above, then the icon, the number and its unit on
 * one line. The icon always sits beside the value, never beside the label.
 */
export function NumberWithIcon({
  label,
  icon,
  iconColor,
  value,
  unit,
  note,
  size = 'small',
  after,
  testID,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const large = size === 'large';
  return (
    <View testID={testID}>
      <AppText
        variant="caption"
        color={colors.textMuted}
        style={large ? styles.labelLarge : styles.label}
        numberOfLines={1}
      >
        {label}
      </AppText>
      <View style={styles.valueLine} testID={testID ? `${testID}-value` : undefined}>
        <Icon
          name={icon}
          size={large ? 18 : 15}
          color={iconColor}
          testID={testID ? `${testID}-icon` : undefined}
        />
        <AppText variant="number" style={large ? styles.large : styles.small}>
          {value}
        </AppText>
        {unit ? (
          <AppText variant="caption" color={colors.textMuted} style={styles.unit}>
            {unit}
          </AppText>
        ) : null}
        {after ? (
          <AppText variant="caption" color={colors.textSecondary} style={styles.after}>
            {after}
          </AppText>
        ) : null}
      </View>
      {note === undefined ? null : typeof note === 'string' ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.note} numberOfLines={2}>
          {note}
        </AppText>
      ) : (
        note
      )}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    label: { fontFamily: fontFamilies.medium, fontSize: 11.5, lineHeight: 15 },
    labelLarge: { fontFamily: fontFamilies.medium, fontSize: 12.5, lineHeight: 16 },
    valueLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
    large: { fontSize: 28, lineHeight: 32, color: colors.text },
    small: { fontSize: 22, lineHeight: 24, color: colors.text },
    unit: { fontFamily: fontFamilies.medium, fontSize: 11.5, lineHeight: 15, marginTop: 4 },
    after: { fontFamily: fontFamilies.semiBold, fontSize: 13, lineHeight: 16, marginTop: 4 },
    note: { fontSize: 11.5, lineHeight: 15, marginTop: 3 },
  });
