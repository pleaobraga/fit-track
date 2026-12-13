import { describe, expect, it } from 'vitest';

import { appVersion } from './appVersion';
import { previewHeaders } from './headers';

describe('appVersion', () => {
  it('is the build time in UTC and the short commit', () => {
    expect(appVersion(new Date(Date.UTC(2026, 11, 12, 18, 53, 7)), '4f2fdce0123456789')).toBe(
      '2026-12-12 18:53 · 4f2fdce',
    );
  });

  it('says dev without a commit', () => {
    expect(appVersion(new Date(Date.UTC(2026, 11, 12, 18, 53)), '')).toBe('2026-12-12 18:53 · dev');
  });
});

describe('previewHeaders', () => {
  const file = [
    '# a comment',
    '/*',
    "  Content-Security-Policy: default-src 'self'; style-src 'self'; upgrade-insecure-requests",
    '  Strict-Transport-Security: max-age=31536000',
    '  X-Frame-Options: DENY',
    '',
    '/version.json',
    '  Cache-Control: no-store',
  ].join('\n');

  it('takes the headers of every page, without what only HTTPS needs', () => {
    expect(previewHeaders(file)).toEqual({
      'Content-Security-Policy': "default-src 'self'; style-src 'self'",
      'X-Frame-Options': 'DENY',
    });
  });
});
