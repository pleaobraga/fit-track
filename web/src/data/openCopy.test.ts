import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { phoneCopy, sqlJs } from '../../test/appDatabase';
import { KNOWN_MIGRATIONS } from './migrations';
import { openCopy } from './openCopy';

describe('openCopy', () => {
  it('opens a copy of the app database and reads its identity', () => {
    const copy = openCopy(sqlJs, phoneCopy('id-s23'));
    expect(copy.ok).toBe(true);
    if (!copy.ok) return;
    expect(copy.identity).toBe('id-s23');
    expect(copy.db.all(sql`SELECT count(*) AS n FROM muscle_groups`)).toEqual([
      { n: expect.any(Number) },
    ]);
  });

  it('refuses bytes that are not a database', () => {
    const copy = openCopy(sqlJs, new TextEncoder().encode('not a database at all, just text'));
    expect(copy).toMatchObject({ ok: false, reason: 'broken' });
  });

  it('refuses a damaged database', () => {
    const bytes = phoneCopy('id-s23');
    const damaged = bytes.slice();
    // Overwrite the middle pages (the header stays valid, so SQLite opens it).
    damaged.fill(0x5a, 4096, Math.min(damaged.length, 4096 * 6));
    expect(openCopy(sqlJs, damaged)).toMatchObject({ ok: false, reason: 'broken' });
  });

  it('refuses a SQLite database that is not the app one', () => {
    const other = new sqlJs.Database();
    other.run('CREATE TABLE notes (text TEXT)');
    expect(openCopy(sqlJs, other.export())).toMatchObject({ ok: false, reason: 'broken' });
  });

  it('refuses a copy migrated by a newer app', () => {
    const copy = openCopy(sqlJs, phoneCopy('id-s23'), KNOWN_MIGRATIONS.slice(0, -1));
    expect(copy).toMatchObject({ ok: false, reason: 'newer' });
  });

  it('opens a copy older than the site', () => {
    const copy = openCopy(sqlJs, phoneCopy('id-s23'), [...KNOWN_MIGRATIONS, Date.UTC(2027, 0, 1)]);
    expect(copy.ok).toBe(true);
  });

  it('refuses a copy without the identity of its data', () => {
    expect(openCopy(sqlJs, phoneCopy(null))).toMatchObject({ ok: false, reason: 'no-identity' });
  });

  it('keeps the bytes as they came', () => {
    const marked = phoneCopy('id-s23');
    const copy = openCopy(sqlJs, marked);
    expect(copy.ok && copy.bytes).toBe(marked);
  });
});
