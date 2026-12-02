import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

export type PickerMode = 'multiple' | 'single';

type OnPick = (ids: string[]) => void;

type PickerParams = {
  mode: PickerMode;
  exclude: string[];
  title?: string;
  /** Why the excluded rows cannot be chosen; the picker says "já está nesta ficha" by default. */
  excludedNote?: string;
};

/** The callback of the screen that opened the picker, waiting for the chosen ids. */
let opener: OnPick | null = null;

/**
 * Hands the chosen exercise ids to the screen that opened the picker, once. With no opener
 * registered, nothing happens.
 */
export function deliverPickedIds(ids: string[]): void {
  const callback = opener;
  opener = null;
  callback?.(ids);
}

/** The ids in the picker's `exclude` route parameter (comma separated). */
export function parseExclude(value: string | undefined): string[] {
  return (value ?? '').split(',').filter((id) => id !== '');
}

/**
 * Opens the exercise picker (`/pick-exercise`) and gives the ids it picks to `onPick`. The
 * callback is dropped once delivered, and when the screen that opened the picker unmounts. A
 * `title` replaces the picker's top-bar text, and an `excludedNote` replaces the caption of the
 * excluded rows ("já está nesta ficha"); without them the route parameters are as they always were.
 */
export function usePickerResult(onPick: OnPick): {
  open(params: PickerParams): void;
} {
  const router = useRouter();
  const latest = useRef(onPick);
  const mine = useRef<OnPick | null>(null);

  useEffect(() => {
    latest.current = onPick;
  }, [onPick]);

  useEffect(
    () => () => {
      if (mine.current !== null && opener === mine.current) opener = null;
    },
    [],
  );

  const open = useCallback(
    (params: PickerParams) => {
      const callback: OnPick = (ids) => latest.current(ids);
      mine.current = callback;
      opener = callback;
      router.push({
        pathname: '/pick-exercise',
        params: {
          mode: params.mode,
          ...(params.title !== undefined ? { title: params.title } : {}),
          ...(params.excludedNote !== undefined ? { excludedNote: params.excludedNote } : {}),
          ...(params.exclude.length > 0 ? { exclude: params.exclude.join(',') } : {}),
        },
      });
    },
    [router],
  );

  return { open };
}

const createdListeners = new Set<(id: string) => void>();

/**
 * Tells an open picker that the form it sent the user to has just created an exercise. With no
 * picker open (the form came from the exercise list) nothing happens.
 */
export function notifyExerciseCreated(id: string): void {
  createdListeners.forEach((listener) => listener(id));
}

/** Listens for exercises created from the form; returns the function that stops listening. */
export function subscribeExerciseCreated(listener: (id: string) => void): () => void {
  createdListeners.add(listener);
  return () => {
    createdListeners.delete(listener);
  };
}
