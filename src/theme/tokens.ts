export const colors = {
  background: '#000000',
  surface0: '#0E0F10',
  surface1: '#141516',
  surface2: '#202224',
  surface3: '#2A2C2F',
  line1: '#1F2123',
  line2: '#33363A',
  line3: '#4A4E53',
  text: '#F2F0EA',
  textSecondary: '#B9BBBF',
  textMuted: '#8C9096',
  textFaint: '#6E7278',
  accent: '#F2B824',
  // The search match in a row that cannot be chosen (mockup 12).
  accentDim: '#8C7A3A',
  // The tint of a row whose position changed: rgba(242,184,36,.07) over black (mockup 29).
  accentSurface: '#110D03',
  // The tile behind the icon of a highlighted option of a sheet: a dark yellow (mockup 73, frame 2).
  accentTile: '#3A2E0A',
  warmup: '#5B9BF0',
  // The same blue under its semantic name: the aviso toast and its tinted surface (mockup 23).
  info: '#5B9BF0',
  infoSurface: '#101827',
  infoLine: '#3D5F92',
  // Repetitions are written in the text colour; the name stays so the choice lives in one place.
  reps: '#F2F0EA',
  danger: '#F08A7B',
  // The red area uncovered by swiping a row of the routine editor, and the white written on it
  // (mockup 45); `danger` stays the red of text and borders.
  dangerStrong: '#C8403C',
  onDangerStrong: '#FFFFFF',
  // The app's only green: the triangle of a value that went up on the set card's "last time" line.
  up: '#5FD4A8',
  // The error toast is tinted like the aviso (mockup 23).
  dangerSurface: '#1F1413',
  dangerLine: '#6A3F3A',
} as const;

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
