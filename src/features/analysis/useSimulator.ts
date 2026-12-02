import { useSyncExternalStore } from 'react';

import {
  DEFAULT_COMBINATION,
  MAX_COMBINATIONS,
  MIN_COMBINATIONS,
  type Combination,
} from '@/domain/analysis/simulator';

import { parsePadValue } from '../workout/numberPadInput';

/** A combination and, when it was filled from the last session of an exercise, where from. */
export type SimulatorItem = Combination & { source: string | null }; // "Remada curvada com barra, 26/11"

/** The three numbers of a combination that a tap opens on the number pad. */
export type SimulatorField = 'sets' | 'reps' | 'loadGrams';

const MAX_SETS = 99;

/**
 * The number typed for a field, or null when it is not valid there: 1 to 99 sets, 1 to 999
 * repetitions, a load of 0 to 999,9 kg (in grams). The pad itself does the digits and the comma.
 */
export function parseSimulatorValue(field: SimulatorField, text: string): number | null {
  if (field === 'loadGrams') return parsePadValue(text, 'load');
  const value = parsePadValue(text, 'reps');
  return value !== null && (field === 'reps' || value <= MAX_SETS) ? value : null;
}

function initialItems(): SimulatorItem[] {
  return Array.from({ length: MIN_COMBINATIONS }, () => ({ ...DEFAULT_COMBINATION, source: null }));
}

// The list lives in the module, not in a screen: it survives leaving and returning to the tab,
// and every screen that reads it sees the same one. Nothing of it is saved.
let items: SimulatorItem[] = initialItems();
const listeners = new Set<() => void>();

function setItems(next: SimulatorItem[]): void {
  items = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function update(index: number, patch: Partial<Combination>): void {
  const current = items[index];
  if (current === undefined) return;
  const changed = (Object.keys(patch) as SimulatorField[]).some(
    (field) => patch[field] !== undefined && patch[field] !== current[field],
  );
  // A value typed again as it was is no change by hand: the caption stays.
  if (!changed) return;
  setItems(items.map((item, at) => (at === index ? { ...item, ...patch, source: null } : item)));
}

function add(): void {
  if (items.length >= MAX_COMBINATIONS) return;
  setItems([...items, { ...DEFAULT_COMBINATION, source: null }]);
}

function remove(index: number): void {
  if (items.length <= MIN_COMBINATIONS || items[index] === undefined) return;
  setItems(items.filter((_, at) => at !== index));
}

function fill(index: number, combination: Combination, source: string): void {
  if (items[index] === undefined) return;
  setItems(items.map((item, at) => (at === index ? { ...combination, source } : item)));
}

/** Puts the list back as the app starts it. For tests only: nothing else ever resets it. */
export function resetSimulatorForTests(): void {
  setItems(initialItems());
}

/**
 * The combinations of the simulator (two to six). They are shared by every caller and last
 * while the app is open; nothing is saved. Changing a field by hand clears the caption that says
 * which exercise a combination came from.
 */
export function useSimulator(): {
  items: SimulatorItem[];
  update(index: number, patch: Partial<Combination>): void;
  add(): void;
  remove(index: number): void;
  fill(index: number, combination: Combination, source: string): void;
} {
  const current = useSyncExternalStore(
    subscribe,
    () => items,
    () => items,
  );
  return { items: current, update, add, remove, fill };
}
