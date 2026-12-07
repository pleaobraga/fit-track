import { colors, DEFAULT_THEME_ID, radius, spacing, THEMES, typography } from './tokens';

it('defaults to the Ocean palette with high-contrast button inks', () => {
  expect(DEFAULT_THEME_ID).toBe('ocean');
  expect(colors).toBe(THEMES.ocean.colors);
  expect(colors.background).toBe('#07131A');
  expect(colors.surface0).toBe('#0A1922');
  expect(colors.surface1).toBe('#10232E');
  expect(colors.surface2).toBe('#193342');
  expect(colors.surface3).toBe('#224457');
  expect(colors.line1).toBe('#1D394A');
  expect(colors.line2).toBe('#2B5066');
  expect(colors.line3).toBe('#3E6780');
  expect(colors.text).toBe('#F0F9FF');
  expect(colors.textSecondary).toBe('#C8E3F2');
  expect(colors.textMuted).toBe('#7EA5BA');
  expect(colors.textFaint).toBe('#567B90');
  expect(colors.accent).toBe('#38BDF8');
  expect(colors.accentFill).toBe('#0284C7');
  expect(colors.onAccent).toBe('#FFFFFF');
  expect(colors.warmup).toBe('#5EEAD4');
  expect(colors.warmupFill).toBe('#0F766E');
  expect(colors.onWarmup).toBe('#FFFFFF');
  expect(colors.warmupSet).toBe('#38BDF8');
  expect(colors.warmupSetFill).toBe('#0284C7');
  expect(colors.onWarmupSet).toBe('#FFFFFF');
  expect(colors.warmupSetTile).toBe('#0E3145');
  expect(colors.workSet).toBe('#F2B824');
  expect(colors.workSetFill).toBe('#F2B824');
  expect(colors.onWorkSet).toBe('#FFFFFF');
  expect(colors.workSetTile).toBe('#2E250B');
  expect(colors.reps).toBe(colors.text);
  expect(colors.danger).toBe('#FB7185');
  expect(colors.up).toBe('#4ADE80');
  expect(colors.info).toBe(colors.warmup);
});

it('preserves the Classic (black and yellow) palette intact', () => {
  const classic = THEMES.classic.colors;
  expect(classic.background).toBe('#000000');
  expect(classic.surface0).toBe('#0E0F10');
  expect(classic.surface1).toBe('#141516');
  expect(classic.surface2).toBe('#202224');
  expect(classic.surface3).toBe('#2A2C2F');
  expect(classic.line1).toBe('#1F2123');
  expect(classic.line2).toBe('#33363A');
  expect(classic.line3).toBe('#4A4E53');
  expect(classic.text).toBe('#F2F0EA');
  expect(classic.textSecondary).toBe('#B9BBBF');
  expect(classic.textMuted).toBe('#8C9096');
  expect(classic.textFaint).toBe('#6E7278');
  expect(classic.accent).toBe('#F2B824');
  expect(classic.accentFill).toBe('#F2B824');
  expect(classic.onAccent).toBe('#000000');
  expect(classic.accentDim).toBe('#8C7A3A');
  expect(classic.accentSurface).toBe('#110D03');
  expect(classic.warmup).toBe('#5B9BF0');
  expect(classic.warmupFill).toBe('#5B9BF0');
  expect(classic.onWarmup).toBe('#000000');
  expect(classic.warmupSet).toBe('#5B9BF0');
  expect(classic.warmupSetFill).toBe('#5B9BF0');
  expect(classic.onWarmupSet).toBe('#000000');
  expect(classic.warmupSetTile).toBe('#12233B');
  expect(classic.workSet).toBe('#F2B824');
  expect(classic.workSetFill).toBe('#F2B824');
  expect(classic.onWorkSet).toBe('#000000');
  expect(classic.workSetTile).toBe('#3A2E0A');
  expect(classic.reps).toBe(classic.text);
  expect(classic.danger).toBe('#F08A7B');
  expect(classic.up).toBe('#5FD4A8');
  expect(classic.info).toBe(classic.warmup);
  expect(classic.infoSurface).toBe('#101827');
  expect(classic.infoLine).toBe('#3D5F92');
  expect(classic.dangerSurface).toBe('#1F1413');
  expect(classic.dangerLine).toBe('#6A3F3A');
});

it('gives each simulator combination A to F its own colour in both themes (mockup 164, D30)', () => {
  const colorsOf = (id: keyof typeof THEMES) =>
    THEMES[id].colors.combinations.map((combination) => combination.color);
  expect(colorsOf('ocean')).toEqual([
    '#38BDF8',
    '#5EEAD4',
    '#F2B824',
    '#A78BFA',
    '#FB923C',
    '#F472B6',
  ]);
  expect(colorsOf('classic')).toEqual([
    '#F2B824',
    '#5B9BF0',
    '#5EEAD4',
    '#A78BFA',
    '#FB923C',
    '#F472B6',
  ]);
  for (const theme of Object.values(THEMES)) {
    expect(new Set(theme.colors.combinations.map((c) => c.color)).size).toBe(6);
    expect(theme.colors.combinations.map((c) => c.color)).not.toContain(theme.colors.up);
  }
});

it('keeps the strong red of the "Tirar" swipe area with white text in every theme', () => {
  for (const theme of Object.values(THEMES)) {
    expect(theme.colors.dangerStrong).toBe('#C8403C');
    expect(theme.colors.onDangerStrong).toBe('#FFFFFF');
  }
});

it('uses the condensed family only for title and number', () => {
  expect(typography.title.fontFamily).toContain('BarlowCondensed');
  expect(typography.number.fontFamily).toContain('BarlowCondensed');
  for (const key of ['heading', 'body', 'label', 'caption'] as const) {
    expect(typography[key].fontFamily).not.toContain('Condensed');
  }
});

it('exposes spacing and radius scales', () => {
  expect(spacing.md).toBeGreaterThan(spacing.sm);
  expect(radius.lg).toBeGreaterThan(radius.md);
});
