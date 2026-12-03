import {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_OPTIONS,
  isThemeId,
  type ColorPalette,
  type ThemeDefinition,
  type ThemeId,
} from './themes';

export {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_OPTIONS,
  isThemeId,
  type ColorPalette,
  type ThemeDefinition,
  type ThemeId,
};

/** Default palette (Oceano); interactive components read the active palette via `useColors()`. */
export const colors: ColorPalette = THEMES[DEFAULT_THEME_ID].colors;

// Gaps and paddings used by the approved mockups (4, 8, 12, 16, 20, 28).
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

// Corner radii from the mockups: tags 8, inputs 12, buttons 14, cards 18, sheets 22.
export const radius = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 18,
  sheet: 22,
  full: 999,
} as const;

// Font family names match the keys registered in `src/theme/fonts.ts`.
export const fontFamilies = {
  regular: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semiBold: 'Barlow_600SemiBold',
  condensedSemiBold: 'BarlowCondensed_600SemiBold',
} as const;

export const typography = {
  title: { fontFamily: fontFamilies.condensedSemiBold, fontSize: 34, lineHeight: 38 },
  heading: { fontFamily: fontFamilies.semiBold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fontFamilies.regular, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fontFamilies.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 17 },
  number: { fontFamily: fontFamilies.condensedSemiBold, fontSize: 24, lineHeight: 28 },
} as const;

export type TypographyVariant = keyof typeof typography;
