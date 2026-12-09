import type { ExtraKind, GroupKind, PartsKind, Tempo, WayKind } from './types';

type PartsInfo = {
  /** As the sheet and the set card name it: "Rest-pause". */
  name: string;
  /** Inside a sentence: "rest-pause". */
  word: string;
  /** The article of `word` in a sentence: "o rest-pause", "a série 21". */
  article?: 'o' | 'a';
  /** Whether there is a short pause between its parts. */
  hasPause: boolean;
  /** Whether every part keeps the load of the first. */
  sameLoad: boolean;
  /** How many parts it is born with. */
  initialParts: number;
  /** The sentence the sheet shows under the choices. */
  sentence: string;
};

/** In the order the sheet shows them (mockup 227), after "Sem partes". */
export const PARTS_KINDS: readonly PartsKind[] = [
  'drop_set',
  'rest_pause',
  'myo_reps',
  'cluster',
  'strip_set',
  'mechanical_drop_set',
  'serie_21',
];

export const PARTS: Record<PartsKind, PartsInfo> = {
  drop_set: {
    name: 'Drop set',
    word: 'drop set',
    hasPause: false,
    sameLoad: false,
    initialParts: 3,
    sentence: 'Baixa a carga e continua, sem descanso.',
  },
  rest_pause: {
    name: 'Rest-pause',
    word: 'rest-pause',
    hasPause: true,
    sameLoad: true,
    initialParts: 3,
    sentence: 'Mesma carga, com pausas curtas, até não sair mais nenhuma.',
  },
  myo_reps: {
    name: 'Myo-reps',
    word: 'myo-reps',
    hasPause: true,
    sameLoad: true,
    initialParts: 3,
    sentence: 'Uma série de ativação e mini-séries com pausas curtas.',
  },
  cluster: {
    name: 'Cluster',
    word: 'cluster',
    hasPause: true,
    sameLoad: true,
    initialParts: 3,
    sentence: 'Blocos curtos planejados, com uma pausa entre eles.',
  },
  strip_set: {
    name: 'Strip set',
    word: 'strip set',
    hasPause: false,
    sameLoad: false,
    initialParts: 4,
    sentence: 'Um drop set tirando anilhas, já com quatro partes.',
  },
  mechanical_drop_set: {
    name: 'Drop set mecânico',
    word: 'drop set mecânico',
    hasPause: false,
    sameLoad: true,
    initialParts: 3,
    sentence: 'Mesma carga, mudando a pegada ou o ângulo para continuar.',
  },
  serie_21: {
    name: 'Série 21',
    word: 'série 21',
    article: 'a',
    hasPause: false,
    sameLoad: true,
    initialParts: 3,
    sentence: '7 repetições embaixo, 7 em cima e 7 completas.',
  },
};

/** The three fixed parts of the série 21, each born with 7 planned repetitions. */
export const SERIE_21_LABELS: readonly string[] = ['embaixo', 'em cima', 'completas'];
export const SERIE_21_REPS = 7;

type ExtraInfo = { name: string; short: string; word: string };

export const EXTRA_KINDS: readonly ExtraKind[] = [
  'partials',
  'forced',
  'cheat',
  'negatives',
  'isometric',
];

export const EXTRAS: Record<ExtraKind, ExtraInfo> = {
  partials: { name: 'Parciais', short: 'parc.', word: 'parciais' },
  forced: { name: 'Forçadas', short: 'forç.', word: 'forçadas' },
  cheat: { name: 'Roubadas', short: 'roub.', word: 'roubadas' },
  negatives: { name: 'Negativas', short: 'neg.', word: 'negativas' },
  isometric: { name: 'Isometria no fim', short: 'isom.', word: 'isometria no fim' },
};

type WayInfo = { name: string; word: string };

export const WAY_KINDS: readonly WayKind[] = [
  'tempo',
  'peak',
  'slow_negative',
  'pause',
  'super_slow',
];

export const WAYS: Record<WayKind, WayInfo> = {
  tempo: { name: 'Cadência', word: 'cadência' },
  peak: { name: 'Pico de contração', word: 'pico de contração' },
  slow_negative: { name: 'Negativa lenta', word: 'negativa lenta' },
  pause: { name: 'Pausa na repetição', word: 'pausa na repetição' },
  super_slow: { name: 'Super lenta', word: 'super lenta' },
};

/** Seconds a way with seconds is born with. */
export const WAY_DEFAULT_SECONDS = 2;
/** The tempo a cadência is born with, and the one super lenta is. */
export const DEFAULT_TEMPO: Tempo = [3, 0, 1, 0];
export const SUPER_SLOW_TEMPO: Tempo = [10, 0, 10, 0];

/** In the order the join sheet shows them (mockup 230). */
export const GROUP_KINDS: readonly GroupKind[] = [
  'bi_set',
  'superset',
  'pre_exhaustion',
  'giant_set',
  'circuit',
  'tri_set',
  'post_exhaustion',
];

export const GROUPS: Record<GroupKind, { name: string }> = {
  bi_set: { name: 'Bi-set' },
  superset: { name: 'Superset' },
  pre_exhaustion: { name: 'Pré-exaustão' },
  giant_set: { name: 'Série gigante' },
  circuit: { name: 'Circuito' },
  tri_set: { name: 'Tri-set' },
  post_exhaustion: { name: 'Pós-exaustão' },
};

/** The name marked when exercises are joined: 2 = Bi-set, 3 = Tri-set, 4 or more = Série gigante. */
export function suggestedGroupKind(count: number): GroupKind {
  if (count <= 2) return 'bi_set';
  if (count === 3) return 'tri_set';
  return 'giant_set';
}

/** Limits of the short pause, and the step of its − and +. */
export const MIN_PAUSE_SECONDS = 5;
export const MAX_PAUSE_SECONDS = 120;
export const PAUSE_STEP_SECONDS = 5;

export function isKnownParts(value: unknown): value is PartsKind {
  return typeof value === 'string' && value in PARTS;
}
export function isKnownExtra(value: unknown): value is ExtraKind {
  return typeof value === 'string' && value in EXTRAS;
}
export function isKnownWay(value: unknown): value is WayKind {
  return typeof value === 'string' && value in WAYS;
}
export function isKnownGroup(value: unknown): value is GroupKind {
  return typeof value === 'string' && value in GROUPS;
}
