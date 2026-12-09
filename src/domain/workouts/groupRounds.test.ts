import {
  footNext,
  frameCaption,
  nextStep,
  roundCount,
  roundOf,
  roundOrder,
  roundTitle,
  tagText,
  type RoundMember,
} from './groupRounds';

function member(
  name: string,
  warmups: number,
  works: number,
  { done = [] as string[], skipped = false } = {},
): RoundMember {
  const sets = [
    ...Array.from({ length: warmups }, (_, i) => ({
      id: `${name}-a${i + 1}`,
      kind: 'warmup' as const,
    })),
    ...Array.from({ length: works }, (_, i) => ({
      id: `${name}-t${i + 1}`,
      kind: 'work' as const,
    })),
  ].map((set) => ({ ...set, completedAt: done.includes(set.id) ? 1 : null }));
  return { name, skipped, sets };
}

const ids = (members: RoundMember[]) => roundOrder(members).map((step) => step.setId);

describe('roundOrder', () => {
  it('does the warm-ups alone first, then one work set of each member per round', () => {
    expect(ids([member('A', 2, 4), member('B', 1, 4)])).toEqual([
      'A-a1',
      'A-a2',
      'B-a1',
      'A-t1',
      'B-t1',
      'A-t2',
      'B-t2',
      'A-t3',
      'B-t3',
      'A-t4',
      'B-t4',
    ]);
    expect(roundCount([member('A', 2, 4), member('B', 1, 4)])).toBe(4);
  });

  it('leaves a member with fewer sets out of the later rounds: the rest is done alone at the end', () => {
    expect(ids([member('A', 0, 4), member('B', 0, 2)])).toEqual([
      'A-t1',
      'B-t1',
      'A-t2',
      'B-t2',
      'A-t3',
      'A-t4',
    ]);
  });

  it('leaves a skipped member out', () => {
    const members = [member('A', 0, 2), member('B', 0, 3, { skipped: true }), member('C', 0, 2)];
    expect(ids(members)).toEqual(['A-t1', 'C-t1', 'A-t2', 'C-t2']);
    expect(roundCount(members)).toBe(2);
  });
});

describe('nextStep', () => {
  it('goes to the first set not done after the one just concluded', () => {
    const members = [member('A', 0, 2, { done: ['A-t1'] }), member('B', 0, 2)];
    expect(nextStep(members, 'A-t1')).toEqual({ member: 1, setId: 'B-t1', round: 1 });
    expect(nextStep(members, 'B-t1')).toEqual({ member: 0, setId: 'A-t2', round: 2 });
  });

  it('jumps over sets already done and ends with null', () => {
    const members = [member('A', 0, 2, { done: ['A-t2'] }), member('B', 0, 2, { done: ['B-t2'] })];
    expect(nextStep(members, 'B-t1')).toBeNull();
    expect(nextStep(members, 'unknown')).toBeNull();
  });

  it('keeps the warm-ups not done before the rounds', () => {
    const members = [member('A', 1, 1), member('B', 1, 1)];
    expect(nextStep(members, 'A-a1')?.setId).toBe('B-a1');
    expect(nextStep(members, 'B-a1')?.setId).toBe('A-t1');
  });
});

describe('the labels', () => {
  const members = [member('Agachamento livre', 0, 4), member('Cadeira extensora', 0, 4)];

  it('says the member and the round, never a round past the count', () => {
    expect(tagText('bi_set', 0, 2)).toBe('Bi-set · 1 de 2');
    expect(roundOf(members, 'Cadeira extensora-t2')).toEqual({ round: 2, of: 4 });
    expect(roundOf(members, 'Agachamento livre-t4')).toEqual({ round: 4, of: 4 });
    expect(roundOf([member('A', 1, 1)], 'A-a1')).toBeNull();
    expect(roundTitle('bi_set', { round: 2, of: 4 })).toBe('Bi-set · volta 2 de 4');
    expect(roundTitle('circuit', null)).toBe('Circuito');
  });

  it('writes what comes next in the foot, and the end of a round', () => {
    expect(footNext(members, 'Agachamento livre-t2')).toBe('a seguir: Cadeira extensora');
    expect(footNext(members, 'Cadeira extensora-t2')).toBe(
      'fim da volta 2 de 4 · a seguir: Agachamento livre',
    );
    expect(footNext(members, 'Cadeira extensora-t4')).toBeNull();
  });

  it('says nothing when the next set is of the same exercise', () => {
    const uneven = [member('A', 0, 3), member('B', 0, 1)];
    expect(footNext(uneven, 'B-t1')).toBe('fim da volta 1 de 3 · a seguir: A');
    expect(footNext(uneven, 'A-t2')).toBeNull();
  });
});

describe('frameCaption (mockup 233)', () => {
  it('says the round of the first set to do in Resumo', () => {
    const members = [
      member('A', 1, 4, { done: ['A-a1', 'A-t1'] }),
      member('B', 0, 4, { done: ['B-t1'] }),
    ];
    expect(frameCaption(members, true)).toBe('volta 2 de 4');
  });

  it('says the count while a warm-up is next, with nothing left, and in Treino encerrado', () => {
    expect(frameCaption([member('A', 1, 2), member('B', 0, 2)], true)).toBe('2 exercícios');
    const all = ['A-t1', 'A-t2', 'B-t1', 'B-t2'];
    expect(
      frameCaption([member('A', 0, 2, { done: all }), member('B', 0, 2, { done: all })], true),
    ).toBe('2 exercícios');
    expect(frameCaption([member('A', 0, 2), member('B', 0, 2)], false)).toBe('2 exercícios');
  });
});
