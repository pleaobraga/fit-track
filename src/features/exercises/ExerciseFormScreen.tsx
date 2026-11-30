import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getExercise, type ExerciseDetail } from '@/db/repositories/exercises';
import { listMuscleGroups, type MuscleGroup } from '@/db/repositories/muscleGroups';
import type { Db } from '@/db/types';
import { reportError } from '@/errors/reportError';

import { ExerciseForm } from './ExerciseForm';

type Loaded =
  | { ok: true; groups: MuscleGroup[]; exercise: ExerciseDetail | null }
  | { ok: false; error: unknown };

function load(db: Db, id: string | undefined): Loaded {
  try {
    const groups = listMuscleGroups(db);
    if (id === undefined) return { ok: true, groups, exercise: null };
    const exercise = getExercise(db, id);
    if (exercise === null) return { ok: false, error: new Error(`Exercise not found: ${id}`) };
    return { ok: true, groups, exercise };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * The form at `/exercises/new` (optionally with a `name` to start from) and at
 * `/exercises/[id]`. A missing or unreadable exercise is reported and the screen closes.
 */
export default function ExerciseFormScreen() {
  const db = useDb();
  const router = useRouter();
  const { id, name } = useLocalSearchParams<{ id?: string; name?: string }>();
  const [loaded] = useState(() => load(db, id));

  useEffect(() => {
    if (loaded.ok) return;
    reportError(loaded.error, { screen: 'Cadastro de exercício', action: 'abrir exercício' });
    router.back();
  }, [loaded, router]);

  if (!loaded.ok) return null;
  return (
    <ExerciseForm groups={loaded.groups} exercise={loaded.exercise} initialName={name ?? ''} />
  );
}
