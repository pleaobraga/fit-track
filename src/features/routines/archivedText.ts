import { formatDate } from '@/domain/dates';

function describeWorkouts(count: number): string {
  if (count === 0) return 'Nenhum treino feito com ela.';
  if (count === 1) return '1 treino feito com ela.';
  return `${count} treinos feitos com ela.`;
}

/** "Arquivada em 30/11/2026. 12 treinos feitos com ela." */
export function describeArchival(archivedAt: number, workoutCount: number): string {
  return `Arquivada em ${formatDate(archivedAt)}. ${describeWorkouts(workoutCount)}`;
}
