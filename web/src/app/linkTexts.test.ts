import { describe, expect, it } from 'vitest';

import { failText, stateTexts } from './linkTexts';

describe('link texts', () => {
  it('has nothing beside the QR while waiting (the three steps show)', () => {
    expect(stateTexts({ step: 'starting' })).toBeNull();
    expect(stateTexts({ step: 'waiting', link: 'fittrack://ligar?s=0' })).toBeNull();
  });

  it('names each moment of 279', () => {
    expect(stateTexts({ step: 'linking' })?.title).toBe('Ligando ao celular');
    expect(stateTexts({ step: 'receiving', received: 1, size: 2 })?.title).toBe(
      'Recebendo os seus dados',
    );
    expect(stateTexts({ step: 'done', userId: 'a' })?.title).toBe('Pronto');
    expect(stateTexts({ step: 'failed', reason: 'no-channel' })?.title).toBe('Não deu para ligar');
  });

  it('tells a newer app apart from a network failure', () => {
    expect(failText('newer-app')).toContain('versão mais nova do app');
    expect(failText('no-channel')).toContain('não conseguiram se achar');
  });
});
