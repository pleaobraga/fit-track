/** The techniques that turn a set into parts (catalogue A, numbers 1 to 7). */
export type PartsKind =
  | 'drop_set'
  | 'rest_pause'
  | 'myo_reps'
  | 'cluster'
  | 'strip_set'
  | 'mechanical_drop_set'
  | 'serie_21';

/** What comes after the last repetition (catalogue B, 11 to 15). */
export type ExtraKind = 'partials' | 'forced' | 'cheat' | 'negatives' | 'isometric';

/** The ways of doing the repetition (catalogue C, 16 to 20). */
export type WayKind = 'tempo' | 'peak' | 'slow_negative' | 'pause' | 'super_slow';

/** The names a group of exercises can have (catalogue E, 28 to 34). */
export type GroupKind =
  | 'bi_set'
  | 'superset'
  | 'pre_exhaustion'
  | 'giant_set'
  | 'circuit'
  | 'tri_set'
  | 'post_exhaustion';

/** The four seconds of a tempo: down, pause, up, pause. */
export type Tempo = [number, number, number, number];

/** A way of doing the repetition. Tempo and super slow hold a tempo; the others hold seconds. */
export type Way =
  | { kind: 'tempo' | 'super_slow'; tempo: Tempo }
  | { kind: 'peak' | 'slow_negative' | 'pause'; seconds: number };

/**
 * One part of a set. A routine uses only the planned pair; a workout both. Loads are grams in the
 * load type of the set that holds the part.
 */
export type Part = {
  plannedLoadGrams: number | null;
  plannedReps: number | null;
  loadGrams: number | null;
  reps: number | null;
  completedAt: number | null;
  /** Mechanical drop set: the grip or the angle of this part. */
  note: string | null;
};

/** An extra after the last repetition: repetitions, or seconds for the isometric hold; null when not noted. */
export type Extra = { kind: ExtraKind; plannedAmount: number | null; amount: number | null };

export type Parts = {
  kind: PartsKind;
  /** Seconds of the short pause between parts; null follows the default of Configurações. */
  pauseSeconds: number | null;
  items: Part[];
};

/** Everything a set has beyond its load and repetitions. A set with none has no technique (null). */
export type Technique = {
  parts: Parts | null;
  extras: Extra[];
  ways: Way[];
};

/** The defaults of the short pause, in seconds, by technique (Configurações › Pausa curta). */
export type PauseDefaults = Record<'rest_pause' | 'myo_reps' | 'cluster', number>;

export const EMPTY_TECHNIQUE: Technique = { parts: null, extras: [], ways: [] };
