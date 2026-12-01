import { useEffect, useState } from 'react';

type Listener = (focused: boolean) => void;

const listeners = new Set<Listener>();
let focused = true;

/**
 * Gains or loses the focus of every screen using `useFocusEffect` from this module. Wrap the call
 * in `act`. For tests only.
 */
export function setScreenFocused(value: boolean): void {
  focused = value;
  listeners.forEach((listener) => listener(value));
}

/** Puts the focus back, for the next test. For tests only. */
export function resetScreenFocus(): void {
  focused = true;
}

/**
 * Stands in for `useFocusEffect` of expo-router: the effect runs while the screen is focused (at
 * first, unless `setScreenFocused(false)` came before) and its cleanup runs when the focus is
 * lost. For tests only.
 */
export function useFocusEffect(effect: () => void | (() => void)): void {
  const [on, setOn] = useState(focused);
  useEffect(() => {
    listeners.add(setOn);
    return () => {
      listeners.delete(setOn);
    };
  }, []);
  useEffect(() => (on ? effect() : undefined), [on, effect]);
}
