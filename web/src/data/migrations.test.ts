import { readdirSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import { describe, expect, it } from 'vitest';

import { KNOWN_MIGRATIONS, migrationTimes } from './migrations';

describe('migrationTimes', () => {
  it('reads the time of each migration folder, oldest first', () => {
    expect(
      migrationTimes([
        '../../../drizzle/20261210160419_garmin/migration.sql',
        '../../../drizzle/20261130185123_great_puff_adder/migration.sql',
        '../../../drizzle/meta/_journal.json',
      ]),
    ).toEqual([Date.UTC(2026, 10, 30, 18, 51, 23), Date.UTC(2026, 11, 10, 16, 4, 19)]);
  });

  it("knows every migration of the app's drizzle folder", () => {
    const folders = readdirSync(fileURLToPath(new URL('../../../drizzle', import.meta.url))).filter(
      (name) => /^\d{14}_/.test(name),
    );
    expect(KNOWN_MIGRATIONS).toHaveLength(folders.length);
    expect(KNOWN_MIGRATIONS[0]).toBe(Date.UTC(2026, 10, 30, 18, 51, 23));
  });
});
