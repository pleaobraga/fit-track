import { View } from 'react-native';

/** The four numbers `measureInWindow` hands its callback. */
export type WindowBox = { x: number; y: number; width: number; height: number };

type Callback = (x: number, y: number, width: number, height: number) => void;

/** `measureInWindow` takes its callback as the one argument; the spy is typed loosely. */
function callbackOf(args: unknown[]): Callback | null {
  const [callback] = args;
  return typeof callback === 'function' ? (callback as Callback) : null;
}

/**
 * Makes every `measureInWindow` answer at once with `box`. (Jest's own never calls back, which is
 * what a measure that has not answered yet looks like.) Restore the returned spy when done. For
 * tests only.
 */
export function answerMeasureInWindow(box: WindowBox): jest.SpyInstance {
  return jest.spyOn(View.prototype, 'measureInWindow').mockImplementation((...args: unknown[]) => {
    callbackOf(args)?.(box.x, box.y, box.width, box.height);
  });
}

/**
 * Makes `measureInWindow` hold its callbacks until the test answers them, in the order they were
 * asked: `answer(index, box)` is the late answer of the `index`th measure. Restore the returned
 * spy when done. For tests only.
 */
export function deferMeasureInWindow(): {
  spy: jest.SpyInstance;
  asked: () => number;
  answer: (index: number, box: WindowBox) => void;
} {
  const callbacks: Callback[] = [];
  const spy = jest
    .spyOn(View.prototype, 'measureInWindow')
    .mockImplementation((...args: unknown[]) => {
      const callback = callbackOf(args);
      if (callback) callbacks.push(callback);
    });
  return {
    spy,
    asked: () => callbacks.length,
    answer: (index, box) => callbacks[index]?.(box.x, box.y, box.width, box.height),
  };
}
