import { describeArchivedOn, describeReactivation, describeRoutineWorkouts } from './archivedText';

const archivedAt = new Date(2026, 10, 30, 18, 42).getTime();

describe('describeRoutineWorkouts', () => {
  it('says no workout was done with the routine', () => {
    expect(describeRoutineWorkouts(0)).toBe('Nenhum treino feito com ela.');
  });

  it('uses the singular for one workout', () => {
    expect(describeRoutineWorkouts(1)).toBe('1 treino feito com ela.');
  });

  it('counts several workouts', () => {
    expect(describeRoutineWorkouts(12)).toBe('12 treinos feitos com ela.');
  });
});

describe('describeArchivedOn', () => {
  it('says the day a routine was archived (feminine by default)', () => {
    expect(describeArchivedOn(archivedAt)).toBe('Arquivada em 30/11/2026');
  });

  it('says the day an exercise was archived', () => {
    expect(describeArchivedOn(archivedAt, 'masculine')).toBe('Arquivado em 30/11/2026');
  });
});

describe('describeReactivation', () => {
  it('names the routine that came back', () => {
    expect(describeReactivation('Ficha C')).toBe('Ficha C reativada');
  });
});
