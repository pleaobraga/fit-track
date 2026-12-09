import { parseTechnique, serializeTechnique } from './codec';
import type { Technique } from './types';

const part = (plannedReps: number | null) => ({
  plannedLoadGrams: 60000,
  plannedReps,
  loadGrams: null,
  reps: null,
  completedAt: null,
  note: null,
});

const restPause: Technique = {
  parts: { kind: 'rest_pause', pauseSeconds: 15, items: [part(10), part(4), part(3)] },
  extras: [{ kind: 'partials', plannedAmount: 2, amount: null }],
  ways: [{ kind: 'peak', seconds: 2 }],
};

describe('serializeTechnique', () => {
  it('gives null for no technique and for an empty one', () => {
    expect(serializeTechnique(null)).toBeNull();
    expect(serializeTechnique({ parts: null, extras: [], ways: [] })).toBeNull();
  });

  it('round-trips a technique', () => {
    expect(parseTechnique(serializeTechnique(restPause))).toEqual(restPause);
  });

  it('writes the same text for the same technique, whatever the key order', () => {
    const reordered = {
      ways: restPause.ways,
      extras: restPause.extras,
      parts: restPause.parts,
    } as Technique;
    expect(serializeTechnique(reordered)).toBe(serializeTechnique(restPause));
  });
});

describe('parseTechnique', () => {
  it('gives null for null, for text that is not JSON and for an object with nothing known', () => {
    expect(parseTechnique(null)).toBeNull();
    expect(parseTechnique('{oops')).toBeNull();
    expect(parseTechnique('{"color":"red"}')).toBeNull();
    expect(parseTechnique('42')).toBeNull();
  });

  it('drops an unknown kind and keeps the rest', () => {
    const text = JSON.stringify({
      parts: { kind: 'future_kind', pauseSeconds: null, items: [] },
      extras: [
        { kind: 'partials', plannedAmount: null, amount: 3 },
        { kind: 'mystery', plannedAmount: 1, amount: 1 },
      ],
      ways: [{ kind: 'warp', seconds: 2 }],
    });
    expect(parseTechnique(text)).toEqual({
      parts: null,
      extras: [{ kind: 'partials', plannedAmount: null, amount: 3 }],
      ways: [],
    });
  });

  it('reads a missing number as null', () => {
    const text = JSON.stringify({ parts: { kind: 'drop_set', items: [{}] }, extras: [], ways: [] });
    expect(parseTechnique(text)?.parts).toEqual({
      kind: 'drop_set',
      pauseSeconds: null,
      items: [
        {
          plannedLoadGrams: null,
          plannedReps: null,
          loadGrams: null,
          reps: null,
          completedAt: null,
          note: null,
        },
      ],
    });
  });

  it('reads a tempo only with four numbers', () => {
    const text = JSON.stringify({
      parts: null,
      extras: [],
      ways: [
        { kind: 'tempo', tempo: [3, 0, 1, 0] },
        { kind: 'super_slow', tempo: [1, 2] },
      ],
    });
    expect(parseTechnique(text)?.ways).toEqual([{ kind: 'tempo', tempo: [3, 0, 1, 0] }]);
  });
});
