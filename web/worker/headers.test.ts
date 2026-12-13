import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import { describe, expect, it } from 'vitest';

const file = readFileSync(fileURLToPath(new URL('../public/_headers', import.meta.url)), 'utf8');
const header = (name: string) =>
  new RegExp(`^\\s+${name}: (.+)$`, 'm').exec(file)?.[1]?.trim() ?? '';

describe("the site's headers", () => {
  it('never let a cache keep version.json', () => {
    expect(file).toMatch(/^\/version\.json\n\s+Cache-Control: no-store$/m);
  });

  it('apply to every page', () => {
    expect(file).toMatch(/^\/\*$/m);
  });

  it('allow only the site itself: no other script, no frame, no form, no plugin', () => {
    const csp = header('Content-Security-Policy');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).toMatch(/style-src 'self' 'sha256-[A-Za-z0-9+/]+=';/);
    expect(csp).not.toMatch(/(^|\s)'unsafe-eval'/);
    expect(csp).not.toMatch(/https?:/);
  });

  it('keep the site on HTTPS, out of frames, and the camera off', () => {
    expect(header('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(header('X-Frame-Options')).toBe('DENY');
    expect(header('X-Content-Type-Options')).toBe('nosniff');
    expect(header('Referrer-Policy')).toBe('no-referrer');
    expect(header('Permissions-Policy')).toContain('camera=()');
  });
});
