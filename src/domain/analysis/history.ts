import { formatMonthTitle } from '@/domain/planning/calendar';

/** Groups items under the title of their month ("novembro de 2026"), keeping the order given. */
export function groupHistoryByMonth<T extends { date: string }>(
  items: readonly T[],
): { title: string; items: T[] }[] {
  const groups = new Map<string, { title: string; items: T[] }>();
  for (const item of items) {
    const key = item.date.slice(0, 7);
    let group = groups.get(key);
    if (!group) {
      const [year, month] = key.split('-').map(Number);
      group = { title: formatMonthTitle(year ?? 0, month ?? 1), items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}
