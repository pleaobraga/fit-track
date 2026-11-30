import { eq } from 'drizzle-orm';

import { normalizeText } from '@/domain/text';

import { appliedSeeds, exercises, muscleGroups } from './schema';
import { seedDatabase } from './seed';
import { SEED_GROUPS } from './seedData';
import { createTestDb } from './testing/createTestDb';

const GROUP_ORDER = [
  'Peito',
  'Costas',
  'Ombros',
  'Trapézio',
  'Bíceps',
  'Tríceps',
  'Antebraço',
  'Quadríceps',
  'Posterior de coxa',
  'Glúteos',
  'Panturrilha',
  'Abdômen',
  'Lombar',
];

describe('seedDatabase', () => {
  it('loads 13 muscle groups and 90 exercises', () => {
    const db = createTestDb();
    seedDatabase(db);
    expect(db.select().from(muscleGroups).all()).toHaveLength(13);
    expect(db.select().from(exercises).all()).toHaveLength(90);
  });

  it('uses the group order from the spec', () => {
    const db = createTestDb();
    seedDatabase(db);
    const groups = db.select().from(muscleGroups).orderBy(muscleGroups.sortOrder).all();
    expect(groups.map((group) => group.name)).toEqual(GROUP_ORDER);
    expect(groups.every((group) => group.isBuiltin)).toBe(true);
  });

  it('keeps exercise names exactly as in the spec and links each to its group', () => {
    const db = createTestDb();
    seedDatabase(db);
    const [group] = db.select().from(muscleGroups).where(eq(muscleGroups.name, 'Quadríceps')).all();
    const quadriceps = db
      .select()
      .from(exercises)
      .where(eq(exercises.muscleGroupId, group?.id ?? ''))
      .all();
    expect(quadriceps.map((exercise) => exercise.name)).toContain('Leg press 45°');
    expect(quadriceps).toHaveLength(10);
  });

  it('gives every record an id and timestamps, and every exercise a seed key', () => {
    const db = createTestDb();
    seedDatabase(db);
    const rows = [...db.select().from(muscleGroups).all(), ...db.select().from(exercises).all()];
    expect(new Set(rows.map((row) => row.id)).size).toBe(103);
    expect(rows.every((row) => row.createdAt > 0 && row.updatedAt > 0)).toBe(true);
    const seedKeys = db
      .select()
      .from(exercises)
      .all()
      .map((exercise) => exercise.seedKey);
    expect(seedKeys.every((key) => key?.startsWith('exercise:'))).toBe(true);
    expect(new Set(seedKeys).size).toBe(90);
  });

  it('records every applied seed key', () => {
    const db = createTestDb();
    seedDatabase(db);
    const keys = db
      .select()
      .from(appliedSeeds)
      .all()
      .map((row) => row.seedKey);
    expect(keys).toHaveLength(103);
    expect(keys).toContain('group:posterior de coxa');
    expect(keys).toContain('exercise:leg press 45°');
  });

  it('is idempotent', () => {
    const db = createTestDb();
    seedDatabase(db);
    seedDatabase(db);
    expect(db.select().from(muscleGroups).all()).toHaveLength(13);
    expect(db.select().from(exercises).all()).toHaveLength(90);
    expect(db.select().from(appliedSeeds).all()).toHaveLength(103);
  });

  it('does not bring back an exercise the user renamed or archived', () => {
    const db = createTestDb();
    seedDatabase(db);
    db.update(exercises)
      .set({ name: 'Peck deck', nameNormalized: 'peck deck' })
      .where(eq(exercises.seedKey, 'exercise:voador'))
      .run();
    db.update(exercises)
      .set({ archivedAt: 1_700_000_000_000 })
      .where(eq(exercises.seedKey, 'exercise:bom dia'))
      .run();

    seedDatabase(db);

    expect(db.select().from(exercises).all()).toHaveLength(90);
    const [renamed] = db
      .select()
      .from(exercises)
      .where(eq(exercises.seedKey, 'exercise:voador'))
      .all();
    expect(renamed?.name).toBe('Peck deck');
    const [archived] = db
      .select()
      .from(exercises)
      .where(eq(exercises.seedKey, 'exercise:bom dia'))
      .all();
    expect(archived?.archivedAt).toBe(1_700_000_000_000);
    expect(db.select().from(exercises).where(eq(exercises.name, 'Voador')).all()).toHaveLength(0);
  });
});

describe('seed keys', () => {
  const entries = SEED_GROUPS.flatMap((group) => [
    { name: group.name, seedKey: group.seedKey, prefix: 'group:' },
    ...group.exercises.map((exercise) => ({
      name: exercise.name,
      seedKey: exercise.seedKey,
      prefix: 'exercise:',
    })),
  ]);

  it('has 103 unique keys', () => {
    expect(entries).toHaveLength(103);
    expect(new Set(entries.map((entry) => entry.seedKey)).size).toBe(103);
  });

  it('follows the prefix plus normalized name convention', () => {
    for (const entry of entries) {
      expect(entry.seedKey).toBe(`${entry.prefix}${normalizeText(entry.name)}`);
    }
  });

  it('pins accented keys as literals, so they never change', () => {
    const keys = new Set(entries.map((entry) => entry.seedKey));
    expect(keys.has('group:triceps')).toBe(true);
    expect(keys.has('group:abdomen')).toBe(true);
    expect(keys.has('exercise:elevacao pelvica')).toBe(true);
    expect(keys.has('exercise:leg press 45°')).toBe(true);
  });
});

describe('foreign keys', () => {
  it('rejects an exercise whose muscle group does not exist', () => {
    const db = createTestDb();
    expect(() =>
      db
        .insert(exercises)
        .values({
          id: 'e1',
          name: 'Orphan',
          nameNormalized: 'orphan',
          muscleGroupId: 'missing',
          createdAt: 1,
          updatedAt: 1,
        })
        .run(),
    ).toThrow();
  });
});
