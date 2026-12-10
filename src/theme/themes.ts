export type ThemeId = 'ocean' | 'classic';

export const DEFAULT_THEME_ID: ThemeId = 'ocean';

export type ColorPalette = {
  background: string;
  surface0: string;
  surface1: string;
  surface2: string;
  surface3: string;
  line1: string;
  line2: string;
  line3: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  /** Primary highlight for text, icons, dumbbells, bars and chart lines. */
  accent: string;
  /** Filled background for primary buttons and active controls. */
  accentFill: string;
  /** High-contrast ink drawn over `accentFill`. */
  onAccent: string;
  /** Search match in a row that cannot be chosen (mockup 12). */
  accentDim: string;
  /** Tint of a row whose position changed (mockup 29). */
  accentSurface: string;
  /** Tile behind the icon of a highlighted sheet option (mockup 73, frame 2). */
  accentTile: string;
  /** Warm-up highlight for text, icons and dumbbells. */
  warmup: string;
  /** Filled background for warm-up buttons (e.g. "Concluir série"). */
  warmupFill: string;
  /** High-contrast ink drawn over `warmupFill`. */
  onWarmup: string;
  /** Soft tile behind warm-up/secondary icons and tags (mockups 76–104). */
  warmupTile: string;
  /** Dedicated colour tokens for sets (mockups 112): only where sets are defined or displayed. */
  warmupSet: string;
  warmupSetFill: string;
  onWarmupSet: string;
  warmupSetTile: string;
  workSet: string;
  workSetFill: string;
  onWorkSet: string;
  workSetTile: string;
  /** The edge of a done part of a set (mockup 224) and of an extra chip (226). */
  workSetLine: string;
  /** The name of an extra still to do, on its dashed chip (226). */
  workSetDim: string;
  /** The edge of the group tag, in the secondary accent (mockup 231). */
  warmupLine: string;
  /** Semantic name for the aviso toast highlight (matches `warmup`). */
  info: string;
  infoSurface: string;
  infoLine: string;
  /** Repetitions use the main text colour; kept named so the choice lives in one place. */
  reps: string;
  danger: string;
  /** Red area uncovered by swiping a row of the routine editor, and the white on it (mockup 45). */
  dangerStrong: string;
  onDangerStrong: string;
  /** Triangle of a value that went up on the set card's diff and evolution views. */
  up: string;
  /** Soft tile behind completed/positive badges (e.g. "✓ Feito" in mockups 78, 83, 97, 103). */
  upSurface: string;
  /** A workout in progress (mockups 135 and 138): the status tag and the card's left rail. */
  live: string;
  liveSurface: string;
  liveLine: string;
  /** The time pill on a filled accent button (the paused foot): its fill and its edge. */
  onAccentPill: string;
  onAccentPillLine: string;
  dangerSurface: string;
  dangerLine: string;
  /** A notice that something is near its end, not wrong yet (the Garmin key, mockup 270): text and tile. */
  caution: string;
  cautionTile: string;
  /** The four sleep stages of the Saúde tab (mockup 260). */
  sleepDeep: string;
  sleepLight: string;
  sleepRem: string;
  sleepAwake: string;
  /** The five heart-rate zones, Z1 to Z5 (mockup 261). */
  zone1: string;
  zone2: string;
  zone3: string;
  zone4: string;
  zone5: string;
  /** The resting part of a day's calories (mockup 262). */
  restingCalories: string;
  /**
   * The simulator's combinations A to F, one colour each (mockup 164, D30): the bar and letter,
   * and the tile behind the letter. None is the green or the red of "up" and "down".
   */
  combinations: readonly CombinationColor[];
};

export type CombinationColor = { color: string; tile: string };

const SHARED_COMBINATIONS: readonly CombinationColor[] = [
  { color: '#A78BFA', tile: '#231C3D' }, // D violet
  { color: '#FB923C', tile: '#36200F' }, // E orange
  { color: '#F472B6', tile: '#371528' }, // F pink
];

export type ThemeDefinition = {
  id: ThemeId;
  name: string;
  subtitle: string;
  colors: ColorPalette;
};

const OCEAN_COLORS: ColorPalette = {
  background: '#07131A',
  surface0: '#0A1922',
  surface1: '#10232E',
  surface2: '#193342',
  surface3: '#224457',
  line1: '#1D394A',
  line2: '#2B5066',
  line3: '#3E6780',
  text: '#F0F9FF',
  textSecondary: '#C8E3F2',
  textMuted: '#7EA5BA',
  textFaint: '#567B90',
  accent: '#38BDF8',
  accentFill: '#0284C7',
  onAccent: '#FFFFFF',
  accentDim: '#1E6B94',
  accentSurface: '#0B2332',
  accentTile: '#0E3145',
  warmup: '#5EEAD4',
  warmupFill: '#0F766E',
  onWarmup: '#FFFFFF',
  warmupTile: '#0D3033',
  warmupSet: '#38BDF8',
  warmupSetFill: '#0284C7',
  onWarmupSet: '#FFFFFF',
  warmupSetTile: '#0E3145',
  workSet: '#F2B824',
  workSetFill: '#F2B824',
  onWorkSet: '#FFFFFF',
  workSetTile: '#2E250B',
  workSetLine: '#6E5412',
  workSetDim: '#9A7A22',
  warmupLine: '#1E5552',
  info: '#5EEAD4',
  infoSurface: '#0C282B',
  infoLine: '#1D6B68',
  reps: '#F0F9FF',
  danger: '#FB7185',
  dangerStrong: '#C8403C',
  onDangerStrong: '#FFFFFF',
  up: '#4ADE80',
  upSurface: '#0F332B',
  live: '#F2B824',
  liveSurface: '#2E250B',
  liveLine: '#6E5412',
  onAccentPill: 'rgba(7, 19, 26, 0.30)',
  onAccentPillLine: 'rgba(255, 255, 255, 0.22)',
  dangerSurface: '#28131B',
  dangerLine: '#75293E',
  caution: '#F2B824',
  cautionTile: '#2E250B',
  sleepDeep: '#0284C7',
  sleepLight: '#38BDF899',
  sleepRem: '#5EEAD4',
  sleepAwake: '#F2B824',
  zone1: '#7EA5BA',
  zone2: '#38BDF8',
  zone3: '#5EEAD4',
  zone4: '#F2B824',
  zone5: '#FB7185',
  restingCalories: '#3A5566',
  combinations: [
    { color: '#38BDF8', tile: '#0E3145' }, // A blue
    { color: '#5EEAD4', tile: '#0D3033' }, // B turquoise
    { color: '#F2B824', tile: '#2E250B' }, // C yellow
    ...SHARED_COMBINATIONS,
  ],
};

const CLASSIC_COLORS: ColorPalette = {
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
  accentFill: '#F2B824',
  onAccent: '#000000',
  accentDim: '#8C7A3A',
  accentSurface: '#110D03',
  accentTile: '#3A2E0A',
  warmup: '#5B9BF0',
  warmupFill: '#5B9BF0',
  onWarmup: '#000000',
  warmupTile: '#12233B',
  warmupSet: '#5B9BF0',
  warmupSetFill: '#5B9BF0',
  onWarmupSet: '#000000',
  warmupSetTile: '#12233B',
  workSet: '#F2B824',
  workSetFill: '#F2B824',
  onWorkSet: '#000000',
  workSetTile: '#3A2E0A',
  workSetLine: '#8C7A3A',
  workSetDim: '#A8892E',
  warmupLine: '#24426B',
  info: '#5B9BF0',
  infoSurface: '#101827',
  infoLine: '#3D5F92',
  reps: '#F2F0EA',
  danger: '#F08A7B',
  dangerStrong: '#C8403C',
  onDangerStrong: '#FFFFFF',
  up: '#5FD4A8',
  upSurface: '#112B22',
  live: '#F2B824',
  liveSurface: '#3A2E0A',
  liveLine: '#8C7A3A',
  onAccentPill: 'rgba(0, 0, 0, 0.14)',
  onAccentPillLine: 'rgba(0, 0, 0, 0.18)',
  dangerSurface: '#1F1413',
  dangerLine: '#6A3F3A',
  caution: '#F2B824',
  cautionTile: '#3A2E0A',
  sleepDeep: '#2F6FBF',
  sleepLight: '#5B9BF099',
  sleepRem: '#5EEAD4',
  sleepAwake: '#F2B824',
  zone1: '#8C9096',
  zone2: '#5B9BF0',
  zone3: '#5EEAD4',
  zone4: '#F2B824',
  zone5: '#F08A7B',
  restingCalories: '#3A3D42',
  combinations: [
    { color: '#F2B824', tile: '#3A2E0A' }, // A yellow
    { color: '#5B9BF0', tile: '#12233B' }, // B blue
    { color: '#5EEAD4', tile: '#0D3033' }, // C turquoise
    ...SHARED_COMBINATIONS,
  ],
};

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  ocean: {
    id: 'ocean',
    name: 'Oceano',
    subtitle: 'azul-marinho com turquesa',
    colors: OCEAN_COLORS,
  },
  classic: {
    id: 'classic',
    name: 'Clássico',
    subtitle: 'preto com amarelo',
    colors: CLASSIC_COLORS,
  },
};

export const THEME_OPTIONS: { value: ThemeId; label: string; description: string }[] = [
  { value: 'ocean', label: THEMES.ocean.name, description: THEMES.ocean.subtitle },
  { value: 'classic', label: THEMES.classic.name, description: THEMES.classic.subtitle },
];

export function isThemeId(value: string): value is ThemeId {
  return value === 'ocean' || value === 'classic';
}
