import { colors, radius, spacing, typography } from './tokens';

it('uses the approved palette', () => {
  expect(colors.background).toBe('#000000');
  expect(colors.surface0).toBe('#0E0F10');
  expect(colors.surface1).toBe('#141516');
  expect(colors.surface2).toBe('#202224');
  expect(colors.surface3).toBe('#2A2C2F');
  expect(colors.line1).toBe('#1F2123');
  expect(colors.line2).toBe('#33363A');
  expect(colors.line3).toBe('#4A4E53');
  expect(colors.text).toBe('#F2F0EA');
  expect(colors.textSecondary).toBe('#B9BBBF');
  expect(colors.textMuted).toBe('#8C9096');
  expect(colors.textFaint).toBe('#6E7278');
  expect(colors.accent).toBe('#F2B824');
  expect(colors.accentDim).toBe('#8C7A3A');
  expect(colors.warmup).toBe('#5B9BF0');
  expect(colors.reps).toBe(colors.text);
  expect(colors.danger).toBe('#F08A7B');
});

it('adds the strong red of the "Tirar" swipe area, with the white written on it', () => {
  expect(colors.dangerStrong).toBe('#C8403C');
  expect(colors.onDangerStrong).toBe('#FFFFFF');
  expect(colors.danger).toBe('#F08A7B');
});

it('adds the up green token, the only green of the app', () => {
  expect(colors.up).toBe('#5FD4A8');
});

it('adds the tint of a changed row', () => {
  expect(colors.accentSurface).toBe('#110D03');
});

it('names the aviso blue after the warm-up blue, with the tinted toast colours', () => {
  expect(colors.info).toBe(colors.warmup);
  expect(colors.infoSurface).toBe('#101827');
  expect(colors.infoLine).toBe('#3D5F92');
  expect(colors.dangerSurface).toBe('#1F1413');
  expect(colors.dangerLine).toBe('#6A3F3A');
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
