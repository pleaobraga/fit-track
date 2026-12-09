import { screen } from '@testing-library/react-native';

/** The component types above the host element with `testID`, nearest first. */
export function ancestorTypes(testID: string): unknown[] {
  const types: unknown[] = [];
  let fiber = screen.getByTestId(testID).unstable_fiber?.return ?? null;
  while (fiber) {
    types.push(fiber.type);
    fiber = fiber.return;
  }
  return types;
}

/** The `scrollTo` mock of the scroll view behind the host element with `testID`. */
export function scrollToOf(testID: string): jest.Mock {
  let fiber = screen.getByTestId(testID).unstable_fiber?.return ?? null;
  while (fiber) {
    const instance = fiber.stateNode as { scrollTo?: jest.Mock } | null;
    if (instance && typeof instance.scrollTo === 'function') return instance.scrollTo;
    fiber = fiber.return;
  }
  throw new Error(`No scroll view behind ${testID}`);
}

/** The `scrollToEnd` mock of the scroll view behind the host element with `testID`. */
export function scrollToEndOf(testID: string): jest.Mock {
  let fiber = screen.getByTestId(testID).unstable_fiber?.return ?? null;
  while (fiber) {
    const instance = fiber.stateNode as { scrollToEnd?: jest.Mock } | null;
    if (instance && typeof instance.scrollToEnd === 'function') return instance.scrollToEnd;
    fiber = fiber.return;
  }
  throw new Error(`No scroll view behind ${testID}`);
}

/** A layout event as the native side sends it. */
export const layoutEvent = (x: number, width: number) => ({
  nativeEvent: { layout: { x, y: 0, width, height: 44 } },
});
