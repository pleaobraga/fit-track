import {
  addPart,
  applyParts,
  completePartAt,
  dropPendingParts,
  removePartAt,
  removeParts,
  sameLoadFollows,
  setExtraAmount,
  setWayValue,
  toggleExtra,
  toggleWay,
} from './ops';
import type { Technique } from './types';

const plain = { plannedLoadGrams: 60000, plannedReps: 10, loadGrams: null, reps: null };

describe('applyParts', () => {
  it('turns a plain set into three parts, the first with its numbers', () => {
    const technique = applyParts(null, 'rest_pause', plain);
    expect(technique.parts?.kind).toBe('rest_pause');
    expect(technique.parts?.items).toHaveLength(3);
    expect(technique.parts?.items[0]).toMatchObject({ plannedLoadGrams: 60000, plannedReps: 10 });
    // a same-load technique repeats the first load; the repetitions stay empty
    expect(technique.parts?.items[1]).toMatchObject({ plannedLoadGrams: 60000, plannedReps: null });
  });

  it('leaves the other parts of a drop set empty', () => {
    const technique = applyParts(null, 'drop_set', plain);
    expect(technique.parts?.items[1]).toMatchObject({ plannedLoadGrams: null, plannedReps: null });
  });

  it('gives a strip set four parts and a série 21 its three labelled parts of 7', () => {
    expect(applyParts(null, 'strip_set', plain).parts?.items).toHaveLength(4);
    const serie21 = applyParts(null, 'serie_21', plain).parts!.items;
    expect(serie21.map((part) => part.note)).toEqual(['embaixo', 'em cima', 'completas']);
    expect(serie21.map((part) => part.plannedReps)).toEqual([7, 7, 7]);
  });

  it('invents nothing on a set with no numbers', () => {
    const technique = applyParts(null, 'drop_set', {
      plannedLoadGrams: null,
      plannedReps: null,
      loadGrams: null,
      reps: null,
    });
    expect(technique.parts?.items.every((part) => part.plannedReps === null)).toBe(true);
  });

  it('keeps the parts when the kind changes, adding the fourth for a strip set', () => {
    const rest = applyParts(null, 'rest_pause', plain);
    const strip = applyParts(rest, 'strip_set', plain);
    expect(strip.parts?.kind).toBe('strip_set');
    expect(strip.parts?.items).toHaveLength(4);
    expect(strip.parts?.items[0]).toEqual(rest.parts?.items[0]);
  });

  it('keeps the extras and the ways the set had', () => {
    const before: Technique = {
      parts: null,
      extras: [{ kind: 'partials', plannedAmount: 2, amount: null }],
      ways: [{ kind: 'peak', seconds: 2 }],
    };
    const after = applyParts(before, 'drop_set', plain);
    expect(after.extras).toEqual(before.extras);
    expect(after.ways).toEqual(before.ways);
  });

  it('makes the done numbers of a done set its first part, done', () => {
    const technique = applyParts(null, 'rest_pause', {
      plannedLoadGrams: 60000,
      plannedReps: 10,
      loadGrams: 62500,
      reps: 9,
      completedAt: 5,
    });
    expect(technique.parts?.items[0]).toMatchObject({ loadGrams: 62500, reps: 9, completedAt: 5 });
  });
});

describe('removeParts', () => {
  it("gives the first part's numbers back and keeps extras and ways", () => {
    const technique: Technique = {
      ...applyParts(null, 'rest_pause', plain),
      ways: [{ kind: 'peak', seconds: 2 }],
    };
    const { technique: after, numbers } = removeParts(technique);
    expect(numbers).toEqual({
      plannedLoadGrams: 60000,
      plannedReps: 10,
      loadGrams: null,
      reps: null,
    });
    expect(after).toEqual({ parts: null, extras: [], ways: [{ kind: 'peak', seconds: 2 }] });
  });

  it('gives null when nothing else is left', () => {
    expect(removeParts(applyParts(null, 'drop_set', plain)).technique).toBeNull();
  });
});

describe('parts one by one', () => {
  it('adds an empty part and never removes the first', () => {
    const technique = applyParts(null, 'drop_set', plain);
    expect(addPart(technique).parts?.items).toHaveLength(4);
    expect(removePartAt(technique, 0)).toBe(technique);
    expect(removePartAt(technique, 2).parts?.items).toHaveLength(2);
  });

  it('removing parts down to one keeps the technique', () => {
    const one = removePartAt(removePartAt(applyParts(null, 'drop_set', plain), 2), 1);
    expect(one.parts?.kind).toBe('drop_set');
    expect(one.parts?.items).toHaveLength(1);
  });

  it('completes a part and drops the parts not done', () => {
    let technique = applyParts(null, 'rest_pause', plain);
    technique = completePartAt(technique, 0, { loadGrams: 60000, reps: 9 }, 100);
    expect(technique.parts?.items[0]).toMatchObject({
      loadGrams: 60000,
      reps: 9,
      completedAt: 100,
    });
    expect(dropPendingParts(technique).parts?.items).toHaveLength(1);
  });

  it('does not complete a part twice', () => {
    const once = completePartAt(
      applyParts(null, 'drop_set', plain),
      0,
      { loadGrams: 1, reps: 1 },
      1,
    );
    expect(completePartAt(once, 0, { loadGrams: 2, reps: 2 }, 2)).toBe(once);
  });
});

describe('sameLoadFollows', () => {
  it('changes the load of every part not done in a same-load technique', () => {
    let technique = applyParts(null, 'rest_pause', plain);
    technique = completePartAt(technique, 0, { loadGrams: 60000, reps: 9 }, 1);
    const after = sameLoadFollows(technique, 62500);
    expect(after.parts?.items.map((part) => part.plannedLoadGrams)).toEqual([60000, 62500, 62500]);
  });

  it('changes nothing in a drop set', () => {
    const technique = applyParts(null, 'drop_set', plain);
    expect(sameLoadFollows(technique, 62500)).toBe(technique);
  });
});

describe('extras and ways', () => {
  it('turns an extra on and off, and notes its amount', () => {
    let technique = toggleExtra(null, 'partials');
    expect(technique?.extras).toEqual([{ kind: 'partials', plannedAmount: null, amount: null }]);
    technique = setExtraAmount(technique, 'partials', 'amount', 3);
    expect(technique?.extras[0]?.amount).toBe(3);
    expect(toggleExtra(technique, 'partials')).toBeNull();
  });

  it('turns a way on with its default and changes its value', () => {
    let technique = toggleWay(null, 'peak');
    expect(technique?.ways).toEqual([{ kind: 'peak', seconds: 2 }]);
    technique = setWayValue(technique, { kind: 'peak', seconds: 4 });
    expect(technique?.ways).toEqual([{ kind: 'peak', seconds: 4 }]);
    expect(toggleWay(null, 'super_slow')?.ways).toEqual([
      { kind: 'super_slow', tempo: [10, 0, 10, 0] },
    ]);
  });
});
