import { garminRow } from './garminRow';

describe('the Garmin row of Configurações', () => {
  it('says desligado with no key', () => {
    expect(garminRow({ connected: false, refused: false, notice: null, updated: null })).toEqual({
      hint: 'dados do relógio',
      tone: 'muted',
      right: 'desligado',
    });
  });

  it('puts a refused key under the name, in red, with nothing at the right', () => {
    expect(
      garminRow({
        connected: true,
        refused: true,
        notice: { kind: 'soon', days: 2 },
        updated: 'hoje, 08:31',
      }),
    ).toEqual({ hint: 'a Garmin não aceitou a chave', tone: 'danger', right: null });
  });

  it('puts the key notice under the name, in yellow', () => {
    expect(
      garminRow({
        connected: true,
        refused: false,
        notice: { kind: 'soon', days: 3 },
        updated: null,
      }),
    ).toEqual({ hint: 'a chave vence em 3 dias', tone: 'caution', right: null });
    expect(
      garminRow({
        connected: true,
        refused: false,
        notice: { kind: 'expired', on: '2026-12-08' },
        updated: null,
      }).hint,
    ).toBe('a chave venceu em 08/12');
  });

  it('shows the time of the last update, or ligado, with no notice', () => {
    expect(
      garminRow({ connected: true, refused: false, notice: null, updated: 'hoje, 08:31' }),
    ).toEqual({ hint: 'dados do relógio', tone: 'muted', right: 'hoje, 08:31' });
    expect(garminRow({ connected: true, refused: false, notice: null, updated: null }).right).toBe(
      'ligado',
    );
  });
});
