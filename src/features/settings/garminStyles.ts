import { StyleSheet } from 'react-native';

import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';

/** Shared pieces of the Garmin screens (mockups 257 and 270). */
export const createGarminStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    content: { paddingTop: spacing.sm, paddingBottom: spacing.lg },
    section: {
      marginTop: spacing.lg,
      marginBottom: 6,
      marginLeft: 2,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      fontFamily: fontFamilies.semiBold,
    },
    card: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    statusCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 12,
    },
    statusText: { flex: 1, minWidth: 0 },
    tile: {
      width: 34,
      height: 34,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontFamily: fontFamilies.semiBold, fontSize: 16, lineHeight: 22 },
    sub: { fontSize: 13.5, lineHeight: 18, marginTop: 2 },
    note: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'flex-start' },
    noteIcon: { marginTop: 1 },
    noteText: { flex: 1, fontSize: 13, lineHeight: 18 },
    foot: { paddingTop: spacing.sm, paddingBottom: spacing.md },
    smallButton: {
      minHeight: 36,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    smallButtonText: { fontFamily: fontFamilies.semiBold, fontSize: 14 },
    pressed: { opacity: 0.7 },
    busy: { opacity: 0.45 },
  });
