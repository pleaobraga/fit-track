import { act, screen } from '@testing-library/react-native';

/**
 * Drops the item at index `from` of the reorderable list with this `testID` on `to`, as the list
 * reports a drag: by calling its `onReorder`.
 */
export async function reorder(testID: string, from: number, to: number): Promise<void> {
  let fiber = screen.getByTestId(testID).unstable_fiber;
  while (fiber && typeof fiber.memoizedProps?.onReorder !== 'function') fiber = fiber.return;
  const onReorder = fiber?.memoizedProps.onReorder as (event: { from: number; to: number }) => void;
  await act(async () => onReorder({ from, to }));
}
