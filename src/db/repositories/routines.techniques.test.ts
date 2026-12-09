import { eq } from 'drizzle-orm';

import { applyParts } from '@/domain/techniques/ops';
import type { Technique } from '@/domain/techniques/types';
import type { RoutineDraft, SetDraft } from '@/domain/routines/types';
import { exerciseDraft, routineDraft, seededDb } from '@/testing/routineFixtures';

import { plannedSets, routines } from '../schema';
import { getRoutineDraft, getRoutineVersion, listRoutineVersions, saveRoutine } from './routines';

const plainWork: SetDraft = { kind: 'work', loadGrams: 60000, reps: 10 };

function restPause(): Technique {
  const technique = applyParts(null, 'rest_pause', {
    plannedLoadGrams: 60000,
    plannedReps: 10,
    loadGrams: null,
    reps: null,
  });
  return {
    ...technique,
    parts: {
      ...technique.parts!,
      items: technique.parts!.items.map((part, index) => ({
        ...part,
        plannedReps: [10, 4, 3][index] ?? null,
      })),
    },
    ways: [{ kind: 'peak', seconds: 2 }],
  };
}

/** One variation: a squat with a rest-pause set, then a bi-set of two exercises. */
function draftWithTechniques(db: ReturnType<typeof seededDb>): RoutineDraft {
  const base = routineDraft(db);
  return {
    ...base,
    variations: [
      {
        name: null,
        exercises: [
          exerciseDraft(db, 'Leg press 45°', [
            { kind: 'warmup', loadGrams: 20000, reps: 12 },
            { ...plainWork, technique: restPause() },
          ]),
          { ...exerciseDraft(db, 'Remada curvada com barra'), group: { key: 1, kind: 'bi_set' } },
          { ...exerciseDraft(db, 'Puxada alta pela frente'), group: { key: 1, kind: 'bi_set' } },
        ],
      },
    ],
  };
}

describe('routine repository with techniques and groups', () => {
  it('saves and reads back the technique of a set and the group of exercises', () => {
    const db = seededDb();
    const { id } = saveRoutine(db, { draft: draftWithTechniques(db) });
    const read = getRoutineDraft(db, id)!.draft.variations[0]!.exercises;
    expect(read[0]?.sets[1]?.technique).toEqual(restPause());
    expect(read[0]?.sets[0]).not.toHaveProperty('technique');
    expect(read[1]?.group).toEqual({ key: 1, kind: 'bi_set' });
    expect(read[2]?.group).toEqual({ key: 1, kind: 'bi_set' });
    expect(read[0]).not.toHaveProperty('group');
  });

  it("keeps the summary of the parts in the row's own load and repetitions", () => {
    const db = seededDb();
    saveRoutine(db, { draft: draftWithTechniques(db) });
    const row = db
      .select()
      .from(plannedSets)
      .all()
      .find((set) => set.technique !== null);
    expect(row).toMatchObject({ loadGrams: 60000, reps: 17 });
  });

  it('creates no version when a routine without technique is saved again', () => {
    const db = seededDb();
    const draft = routineDraft(db);
    const { id } = saveRoutine(db, { draft });
    const again = getRoutineDraft(db, id)!.draft;
    saveRoutine(db, { id, draft: again });
    expect(db.select().from(routines).where(eq(routines.id, id)).get()?.currentVersion).toBe(1);
  });

  it('creates a version when a technique is put on a set, and the old version still opens', () => {
    const db = seededDb();
    const plain = routineDraft(db);
    const { id } = saveRoutine(db, { draft: plain });
    const withTechnique = getRoutineDraft(db, id)!.draft;
    const first = withTechnique.variations[0]!.exercises[0]!;
    const workIndex = first.sets.findIndex((set) => set.kind === 'work');
    first.sets[workIndex] = { ...first.sets[workIndex]!, technique: restPause() };
    saveRoutine(db, { id, draft: withTechnique });
    expect(listRoutineVersions(db, id)).toHaveLength(2);
    expect(
      getRoutineVersion(db, id, 1)?.variations[0]?.exercises[0]?.sets[workIndex],
    ).not.toHaveProperty('technique');
  });

  it('drops a technique from a warm-up set and a group left with one member', () => {
    const db = seededDb();
    const base = routineDraft(db);
    const draft: RoutineDraft = {
      ...base,
      variations: [
        {
          name: null,
          exercises: [
            exerciseDraft(db, 'Leg press 45°', [
              { kind: 'warmup', loadGrams: 20000, reps: 12, technique: restPause() },
              plainWork,
            ]),
            { ...exerciseDraft(db, 'Remada curvada com barra'), group: { key: 4, kind: 'bi_set' } },
          ],
        },
      ],
    };
    const { id } = saveRoutine(db, { draft });
    const read = getRoutineDraft(db, id)!.draft.variations[0]!.exercises;
    expect(read[0]?.sets[0]).not.toHaveProperty('technique');
    expect(read[1]).not.toHaveProperty('group');
  });
});
