import { execSync } from 'node:child_process';

/**
 * The site's version, made at every build: the build time in UTC and the short commit, e.g.
 * "2026-12-12 18:53 · 4f2fdce". Nobody bumps it: every publish gets a new one. The "•••" menu shows
 * it and `/version.json` says which one is on the server.
 */
export function appVersion(now: Date, commit: string): string {
  const stamp = now.toISOString().slice(0, 16).replace('T', ' ');
  return `${stamp} · ${commit.slice(0, 7) || 'dev'}`;
}

/** The commit being built: GitHub Actions gives it; locally git does; otherwise none. */
export function currentCommit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}
