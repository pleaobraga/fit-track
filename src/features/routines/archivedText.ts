import { formatDate } from '@/domain/dates';

/** "Nenhum treino feito com ela." / "1 treino feito com ela." / "12 treinos feitos com ela." */
export function describeRoutineWorkouts(count: number): string {
  if (count === 0) return 'Nenhum treino feito com ela.';
  if (count === 1) return '1 treino feito com ela.';
  return `${count} treinos feitos com ela.`;
}

/** The foot of an archived card (mockups 171 and 176): "Arquivada em 30/11/2026". */
export function describeArchivedOn(
  archivedAt: number,
  gender: 'feminine' | 'masculine' = 'feminine',
): string {
  return `${gender === 'feminine' ? 'Arquivada' : 'Arquivado'} em ${formatDate(archivedAt)}`;
}

/** The toast after bringing an archived routine back. */
export function describeReactivation(name: string): string {
  return `${name} reativada`;
}
