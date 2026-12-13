import { describe, expect, it } from 'vitest';

import { SITE_VERSION, versionText } from './version';

describe('versionText', () => {
  it("says the build in the computer's time", () => {
    const at = new Date(Date.UTC(2026, 11, 12, 18, 53));
    const two = (value: number) => String(value).padStart(2, '0');
    expect(versionText('2026-12-12 18:53 · 4f2fdce')).toBe(
      `versão de ${two(at.getDate())}/12/2026, ${two(at.getHours())}:${two(at.getMinutes())} · 4f2fdce`,
    );
  });

  it('names the dev build', () => {
    expect(SITE_VERSION).toBe('dev');
    expect(versionText('dev')).toBe('versão de desenvolvimento');
  });
});
