import { applyParts, completePartAt } from './ops';
import {
  changeWords,
  ordinalPart,
  partsLeftOut,
  partsLine,
  techniqueLine,
  namesCandidates,
  techniqueNameList,
  techniqueNames,
  warmupQuestion,
  waysCandidates,
  waysText,
} from './text';
import type { Technique } from './types';

const DEFAULTS = { rest_pause: 15, myo_reps: 10, cluster: 20 };

const restPause: Technique = {
  parts: {
    kind: 'rest_pause',
    pauseSeconds: null,
    items: [10, 4, 3].map((plannedReps) => ({
      plannedLoadGrams: null,
      plannedReps,
      loadGrams: null,
      reps: null,
      completedAt: null,
      note: null,
    })),
  },
  extras: [{ kind: 'partials', plannedAmount: 2, amount: null }],
  ways: [{ kind: 'peak', seconds: 2 }],
};

describe('ordinalPart', () => {
  it('names a part by its place', () => {
    expect(ordinalPart(0)).toBe('1ª parte');
    expect(ordinalPart(2)).toBe('3ª parte');
  });
});

describe('partsLine', () => {
  it('writes the planned repetitions, and an extra after a space', () => {
    expect(partsLine(restPause, 'planned')).toBe('10+4+3 +2');
    expect(partsLine({ ...restPause, extras: [] }, 'planned')).toBe('10+4+3');
  });

  it('writes the done repetitions of a workout set', () => {
    let technique = applyParts(null, 'drop_set', {
      plannedLoadGrams: 47600,
      plannedReps: 8,
      loadGrams: null,
      reps: null,
    });
    technique = completePartAt(technique, 0, { loadGrams: 47600, reps: 8 }, 1);
    technique = completePartAt(technique, 1, { loadGrams: 37600, reps: 6 }, 2);
    expect(partsLine(technique, 'done')).toBe('8+6');
  });

  it('writes a dash for a part with no number', () => {
    expect(
      partsLine(
        applyParts(null, 'drop_set', {
          plannedLoadGrams: null,
          plannedReps: null,
          loadGrams: null,
          reps: null,
        }),
        'planned',
      ),
    ).toBe('–+–+–');
  });
});

describe('techniqueLine', () => {
  it('says the technique, the pause, the ways and the extras', () => {
    expect(techniqueLine(restPause, DEFAULTS)).toBe(
      'rest-pause · 15 s · pico de contração 2 s · + parciais',
    );
  });

  it('leaves out the pause of a technique with none', () => {
    const dropSet: Technique = {
      parts: { ...restPause.parts!, kind: 'drop_set' },
      extras: [],
      ways: [],
    };
    expect(techniqueLine(dropSet, DEFAULTS)).toBe('drop set · 3 partes');
  });
});

describe('waysText', () => {
  it('writes each way with its time', () => {
    expect(
      waysText([
        { kind: 'peak', seconds: 2 },
        { kind: 'tempo', tempo: [3, 0, 1, 0] },
      ]),
    ).toBe('pico de contração 2 s · cadência 3-0-1-0');
  });
});

describe('techniqueNames', () => {
  it('names the parts techniques of the sets once each', () => {
    const dropSet: Technique = { ...restPause, parts: { ...restPause.parts!, kind: 'drop_set' } };
    expect(techniqueNames([restPause, null, dropSet, restPause])).toBe('rest-pause, drop set');
  });

  it('names the extras and ways when no set has parts', () => {
    expect(
      techniqueNames([
        {
          parts: null,
          extras: [{ kind: 'partials', plannedAmount: null, amount: null }],
          ways: [],
        },
        { parts: null, extras: [], ways: [{ kind: 'peak', seconds: 2 }] },
      ]),
    ).toBe('parciais, pico de contração');
  });

  it('is empty with no technique', () => {
    expect(techniqueNames([null, null])).toBe('');
  });
});

describe('changeWords', () => {
  const dropSet: Technique = {
    parts: { ...restPause.parts!, kind: 'drop_set' },
    extras: [],
    ways: [],
  };
  const rest: Technique = { parts: restPause.parts, extras: [], ways: [] };

  it('says a technique that came in, went out or was swapped', () => {
    expect(changeWords(null, rest)).toBe('com rest-pause');
    expect(changeWords(dropSet, null)).toBe('sem drop set');
    expect(changeWords(rest, dropSet)).toBe('drop set no lugar de rest-pause');
  });

  it('says an extra that came in or went out when the parts did not change', () => {
    expect(changeWords(rest, { ...rest, extras: restPause.extras })).toBe('com parciais');
    expect(changeWords({ ...rest, extras: restPause.extras }, rest)).toBe('sem parciais');
  });

  it('is null when nothing a person calls a change happened', () => {
    expect(changeWords(null, null)).toBeNull();
    expect(changeWords(rest, { ...rest, parts: { ...rest.parts!, pauseSeconds: 30 } })).toBeNull();
  });
});

describe('partsLeftOut (mockup 243 · Tela 3)', () => {
  it('says the parts a set ended with 0 leaves out', () => {
    expect(partsLeftOut([4])).toBe('sem a 4ª parte');
    expect(partsLeftOut([3, 4])).toBe('sem a 3ª e a 4ª parte');
    expect(partsLeftOut([3, 4, 5])).toBe('sem as 3 últimas partes');
    expect(partsLeftOut([2, 3, 4, 5])).toBe('sem as 4 últimas partes');
    expect(partsLeftOut([])).toBe('');
  });
});

describe('waysCandidates (mockup 254 · opção 1)', () => {
  const ways = [
    { kind: 'tempo' as const, tempo: [10, 10, 10, 10] as [number, number, number, number] },
    { kind: 'peak' as const, seconds: 2 },
    { kind: 'pause' as const, seconds: 1 },
  ];

  it('gives every way, then each shorter prefix with the number left out', () => {
    expect(waysCandidates(ways)).toEqual([
      { text: 'cadência 10-10-10-10 · pico de contração 2 s · pausa na repetição 1 s', more: 0 },
      { text: 'cadência 10-10-10-10 · pico de contração 2 s', more: 1 },
      { text: 'cadência 10-10-10-10', more: 2 },
    ]);
  });

  it('gives one candidate for one way, and none for none', () => {
    expect(waysCandidates([{ kind: 'peak', seconds: 2 }])).toEqual([
      { text: 'pico de contração 2 s', more: 0 },
    ]);
    expect(waysCandidates([])).toEqual([]);
  });
});

describe('the technique names on the exercise card (mockup 255 · Tela 2)', () => {
  it('lists each name once, the parts techniques first, and joins them as before', () => {
    const technique: Technique = {
      parts: null,
      extras: [{ kind: 'partials', plannedAmount: null, amount: null }],
      ways: [
        { kind: 'peak', seconds: 2 },
        { kind: 'pause', seconds: 1 },
      ],
    };
    expect(techniqueNameList([technique, null, technique])).toEqual([
      'parciais',
      'pico de contração',
      'pausa na repetição',
    ]);
    expect(techniqueNames([technique])).toBe('parciais, pico de contração, pausa na repetição');
  });

  it('gives the names whole, then the first ones and "e mais N"', () => {
    expect(namesCandidates(['a', 'b', 'c'])).toEqual(['a, b, c', 'a, b e mais 1', 'a e mais 2']);
    expect(namesCandidates(['rest-pause'])).toEqual(['rest-pause']);
    expect(namesCandidates([])).toEqual([]);
  });
});

describe('warmupQuestion (mockup 252 · opção 1)', () => {
  const numbers = { plannedLoadGrams: 20_000, plannedReps: 10, loadGrams: null, reps: null };
  const done = (technique: Technique, count: number): Technique => {
    let next = technique;
    for (let index = 0; index < count; index += 1)
      next = completePartAt(next, index, { loadGrams: 20_000, reps: 8 }, 1);
    return next;
  };

  it('is null with no parts or no part done', () => {
    expect(warmupQuestion(null)).toBeNull();
    expect(warmupQuestion(applyParts(null, 'rest_pause', numbers))).toBeNull();
  });

  it('says the technique and the parts done that go', () => {
    const rest = applyParts(null, 'rest_pause', numbers);
    expect(warmupQuestion(done(rest, 2))).toBe(
      'Aquecimento não tem técnica. O rest-pause e as 2 partes já feitas saem desta série.',
    );
    expect(warmupQuestion(done(rest, 1))).toBe(
      'Aquecimento não tem técnica. O rest-pause e a 1 parte já feita saem desta série.',
    );
    expect(warmupQuestion(done(applyParts(null, 'serie_21', numbers), 1))).toBe(
      'Aquecimento não tem técnica. A série 21 e a 1 parte já feita saem desta série.',
    );
  });
});

describe('partsLine with the isometric hold (mockup 253 · opção 1)', () => {
  it('writes the seconds with the unit', () => {
    const rest = applyParts(null, 'rest_pause', {
      plannedLoadGrams: 20_000,
      plannedReps: 10,
      loadGrams: null,
      reps: null,
    });
    const held: Technique = {
      ...rest,
      extras: [{ kind: 'isometric', plannedAmount: 30, amount: null }],
    };
    expect(partsLine(held, 'planned')).toBe('10+–+– +30 s');
  });
});
