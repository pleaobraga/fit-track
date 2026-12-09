import { GROUPS } from '@/domain/techniques/catalog';
import type { GroupKind } from '@/domain/techniques/types';

import type { SetKind } from './types';

/** One exercise of a group, as the order of doing reads it. */
export type RoundMember = {
  name: string;
  skipped: boolean;
  sets: readonly { id: string; kind: SetKind; completedAt: number | null }[];
};

/** One set in the order of doing: whose it is, and its round (null for a warm-up, done alone). */
export type RoundStep = { member: number; setId: string; round: number | null };

/**
 * The order of doing a group (mockup 231): every warm-up of the first member, then of the second,
 * and so on, each alone; then round 1 is the first work set of each member in list order, round 2
 * the second, up to the largest number of work sets. A member with fewer work sets is left out of
 * the later rounds, so the sets left are done alone at the end. A skipped member is left out.
 */
export function roundOrder(members: readonly RoundMember[]): RoundStep[] {
  const steps: RoundStep[] = [];
  members.forEach((member, index) => {
    if (member.skipped) return;
    for (const set of member.sets) {
      if (set.kind === 'warmup') steps.push({ member: index, setId: set.id, round: null });
    }
  });
  const work = members.map((member) =>
    member.skipped ? [] : member.sets.filter((set) => set.kind === 'work'),
  );
  const rounds = Math.max(0, ...work.map((sets) => sets.length));
  for (let round = 1; round <= rounds; round += 1) {
    work.forEach((sets, index) => {
      const set = sets[round - 1];
      if (set) steps.push({ member: index, setId: set.id, round });
    });
  }
  return steps;
}

/** The number of rounds: the largest number of work sets of a member not skipped. */
export function roundCount(members: readonly RoundMember[]): number {
  return Math.max(
    0,
    ...members.map((member) =>
      member.skipped ? 0 : member.sets.filter((set) => set.kind === 'work').length,
    ),
  );
}

/** The first set not done in the order after `afterSetId`; null when nothing is left after it. */
export function nextStep(members: readonly RoundMember[], afterSetId: string): RoundStep | null {
  const order = roundOrder(members);
  const at = order.findIndex((step) => step.setId === afterSetId);
  if (at === -1) return null;
  const done = new Set(
    members.flatMap((member) =>
      member.sets.filter((set) => set.completedAt !== null).map((set) => set.id),
    ),
  );
  return order.slice(at + 1).find((step) => !done.has(step.setId)) ?? null;
}

/** The round of a set: "volta 2 de 4"; null for a warm-up or a set not in the order. */
export function roundOf(
  members: readonly RoundMember[],
  setId: string,
): { round: number; of: number } | null {
  const step = roundOrder(members).find((item) => item.setId === setId);
  if (!step || step.round === null) return null;
  return { round: step.round, of: roundCount(members) };
}

/** "Bi-set · 1 de 2": the group and the place of this member in it. */
export function tagText(kind: GroupKind, memberIndex: number, count: number): string {
  return `${GROUPS[kind].name} · ${memberIndex + 1} de ${count}`;
}

/** "Bi-set · volta 2 de 4", the title of the round sheet; the group name alone outside a round. */
export function roundTitle(kind: GroupKind, round: { round: number; of: number } | null): string {
  return round ? `${GROUPS[kind].name} · volta ${round.round} de ${round.of}` : GROUPS[kind].name;
}

/**
 * The second line of the foot button, about what comes after the set on the card: "a seguir:
 * Cadeira extensora"; "fim da volta 2 de 4 · a seguir: Agachamento livre" when it opens a new round.
 * Null when nothing is left in the group or the next set is of the same exercise (the screen stays).
 */
export function footNext(members: readonly RoundMember[], currentSetId: string): string | null {
  const order = roundOrder(members);
  const current = order.find((step) => step.setId === currentSetId);
  const next = nextStep(members, currentSetId);
  if (!current || !next || next.member === current.member) return null;
  const name = members[next.member]?.name ?? '';
  if (current.round !== null && next.round !== null && next.round > current.round) {
    return `fim da volta ${current.round} de ${roundCount(members)} · a seguir: ${name}`;
  }
  return `a seguir: ${name}`;
}

/**
 * What a group's frame says after its name in Resumo (mockup 233): "volta 2 de 4", the round of the
 * first set to do; "2 exercícios" when nothing is left, the next set is a warm-up, or the workout is
 * over (`live` false, Treino encerrado).
 */
export function frameCaption(members: readonly RoundMember[], live: boolean): string {
  const count = `${members.length} ${members.length === 1 ? 'exercício' : 'exercícios'}`;
  if (!live) return count;
  const done = new Set(
    members.flatMap((member) =>
      member.sets.filter((set) => set.completedAt !== null).map((set) => set.id),
    ),
  );
  const next = roundOrder(members).find((step) => !done.has(step.setId));
  if (!next || next.round === null) return count;
  return `volta ${next.round} de ${roundCount(members)}`;
}
