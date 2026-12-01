import { describeArchival, describeReactivation } from './archivedText';

const archivedAt = new Date(2026, 10, 30, 18, 42).getTime();

describe('describeArchival', () => {
  it('says no workout was done with the routine', () => {
    expect(describeArchival(archivedAt, 0)).toBe(
      'Arquivada em 30/11/2026. Nenhum treino feito com ela.',
    );
  });

  it('uses the singular for one workout', () => {
    expect(describeArchival(archivedAt, 1)).toBe(
      'Arquivada em 30/11/2026. 1 treino feito com ela.',
    );
  });

  it('counts several workouts', () => {
    expect(describeArchival(archivedAt, 12)).toBe(
      'Arquivada em 30/11/2026. 12 treinos feitos com ela.',
    );
  });
});

describe('describeReactivation', () => {
  it('names the routine that came back', () => {
    expect(describeReactivation('Ficha C')).toBe('Ficha C reativada');
  });
});
