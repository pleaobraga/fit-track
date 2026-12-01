import { moveItem } from '@/domain/list';

describe('moveItem', () => {
  it('moves an item down, shifting the ones in between up', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('moves an item up, shifting the ones in between down', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });

  it('gives an unchanged copy when an index is out of range', () => {
    const items = ['a', 'b'];
    const result = moveItem(items, 0, 5);
    expect(result).toEqual(['a', 'b']);
    expect(result).not.toBe(items);
    expect(moveItem(items, -1, 1)).toEqual(['a', 'b']);
    expect(moveItem(items, 2, 0)).toEqual(['a', 'b']);
  });

  it('never changes the list it was given', () => {
    const items = ['a', 'b', 'c'];
    moveItem(items, 0, 2);
    expect(items).toEqual(['a', 'b', 'c']);
  });
});
