import {
  groupsOf,
  joinExercises,
  moveGroup,
  normalizeGroups,
  separateGroup,
  setGroupKind,
  setGroupMembers,
} from './groups';

type Item = { id: string; group?: { key: number; kind: 'bi_set' | 'tri_set' | 'superset' } | null };

const item = (
  id: string,
  key?: number,
  kind: 'bi_set' | 'tri_set' | 'superset' = 'bi_set',
): Item => (key === undefined ? { id } : { id, group: { key, kind } });

const ids = (items: Item[]) => items.map((entry) => entry.id);
const keys = (items: Item[]) => items.map((entry) => entry.group?.key ?? null);

describe('normalizeGroups', () => {
  it('brings the members together in the place of the first and renumbers from 1', () => {
    const result = normalizeGroups([item('a', 7), item('b'), item('c', 7), item('d')]);
    expect(ids(result)).toEqual(['a', 'c', 'b', 'd']);
    expect(keys(result)).toEqual([1, 1, null, null]);
  });

  it('dissolves a group left with one member', () => {
    expect(keys(normalizeGroups([item('a', 3), item('b')]))).toEqual([null, null]);
  });

  it('numbers groups in list order', () => {
    const result = normalizeGroups([item('a', 9), item('b', 9), item('c', 2), item('d', 2)]);
    expect(keys(result)).toEqual([1, 1, 2, 2]);
  });

  it('changes nothing in a list with no group', () => {
    const list = [item('a'), item('b')];
    expect(normalizeGroups(list)).toEqual(list);
  });
});

describe('joinExercises and separateGroup', () => {
  it('joins the chosen exercises next to the first of them', () => {
    const result = joinExercises([item('a'), item('b'), item('c')], [0, 2], 'superset');
    expect(ids(result)).toEqual(['a', 'c', 'b']);
    expect(result[0]?.group).toEqual({ key: 1, kind: 'superset' });
    expect(result[1]?.group).toEqual({ key: 1, kind: 'superset' });
  });

  it('refuses fewer than two', () => {
    const list = [item('a'), item('b')];
    expect(joinExercises(list, [1], 'bi_set')).toBe(list);
  });

  it('takes a joined exercise out of the group it was in', () => {
    const list = [item('a', 1), item('b', 1), item('c', 2), item('d', 2), item('e')];
    const result = joinExercises(list, [1, 4], 'bi_set');
    // a is alone now, c and d keep their group, b and e are the new one
    expect(result.find((entry) => entry.id === 'a')?.group ?? null).toBeNull();
    expect(result.filter((entry) => entry.group).length).toBe(4);
  });

  it('separates a group and keeps every exercise where it was', () => {
    const list = [item('a', 1), item('b', 1), item('c')];
    const result = separateGroup(list, 1);
    expect(ids(result)).toEqual(['a', 'b', 'c']);
    expect(keys(result)).toEqual([null, null, null]);
  });
});

describe('setGroupKind and setGroupMembers', () => {
  it('renames a group', () => {
    const result = setGroupKind([item('a', 1), item('b', 1)], 1, 'tri_set');
    expect(result.every((entry) => entry.group?.kind === 'tri_set')).toBe(true);
  });

  it('changes the members of a group', () => {
    const list = [item('a', 1), item('b', 1), item('c')];
    const result = setGroupMembers(list, 1, [0, 2]);
    expect(ids(result)).toEqual(['a', 'c', 'b']);
    expect(keys(result)).toEqual([1, 1, null]);
  });
});

describe('groupsOf and moveGroup', () => {
  it('gives the runs of a list: a lone exercise or a whole group', () => {
    expect(groupsOf([item('a'), item('b', 1), item('c', 1), item('d')])).toEqual([
      { key: null, start: 0, count: 1 },
      { key: 1, start: 1, count: 2 },
      { key: null, start: 3, count: 1 },
    ]);
  });

  it('moves a whole group', () => {
    const list = [item('a'), item('b', 1), item('c', 1), item('d')];
    expect(ids(moveGroup(list, 1, 0))).toEqual(['b', 'c', 'a', 'd']);
    expect(ids(moveGroup(list, 1, 4))).toEqual(['a', 'd', 'b', 'c']);
  });
});
