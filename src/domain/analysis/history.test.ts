import { groupHistoryByMonth } from './history';

describe('groupHistoryByMonth', () => {
  it('groups newest-first items under the title of their month, keeping the order', () => {
    const groups = groupHistoryByMonth([
      { date: '2026-11-28', id: 'a' },
      { date: '2026-11-02', id: 'b' },
      { date: '2026-10-30', id: 'c' },
    ]);
    expect(groups.map((month) => month.title)).toEqual(['novembro de 2026', 'outubro de 2026']);
    expect(groups.map((month) => month.items.map((item) => item.id))).toEqual([['a', 'b'], ['c']]);
  });

  it('separates the same month of different years', () => {
    const groups = groupHistoryByMonth([{ date: '2026-01-10' }, { date: '2025-01-10' }]);
    expect(groups.map((month) => month.title)).toEqual(['janeiro de 2026', 'janeiro de 2025']);
  });

  it('gives no groups for no items', () => {
    expect(groupHistoryByMonth([])).toEqual([]);
  });
});
