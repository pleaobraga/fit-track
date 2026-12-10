import {
  daysUntil,
  keyEndDate,
  keyNotice,
  keyNoticeText,
  longDate,
  syncFailureText,
  updatedText,
  workoutsWithWatchText,
} from './text';

describe('the key validity', () => {
  it('ends the chosen number of days after connecting', () => {
    expect(keyEndDate('2026-12-10', 30)).toBe('2027-01-09');
    expect(keyEndDate('2026-12-10', 90)).toBe('2027-03-10');
    expect(keyEndDate('2026-12-10', 180)).toBe('2027-06-08');
    expect(keyEndDate('2026-12-10', 365)).toBe('2027-12-10');
  });

  it('warns at 7 days and not at 8, and says when the date is past', () => {
    expect(keyNotice('2026-12-18', '2026-12-10')).toBeNull();
    expect(keyNotice('2026-12-17', '2026-12-10')).toEqual({ kind: 'soon', days: 7 });
    expect(keyNotice('2026-12-10', '2026-12-10')).toEqual({ kind: 'soon', days: 0 });
    expect(keyNotice('2026-12-08', '2026-12-10')).toEqual({ kind: 'expired', on: '2026-12-08' });
    expect(keyNotice(null, '2026-12-10')).toBeNull();
  });

  it('says the days left, or the day the key ended', () => {
    expect(keyNoticeText({ kind: 'soon', days: 6 })).toBe('a chave vence em 6 dias');
    expect(keyNoticeText({ kind: 'soon', days: 1 })).toBe('a chave vence amanhã');
    expect(keyNoticeText({ kind: 'soon', days: 0 })).toBe('a chave vence hoje');
    expect(keyNoticeText({ kind: 'expired', on: '2026-12-08' })).toBe('a chave venceu em 08/12');
  });

  it('counts days across a month', () => {
    expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3);
  });

  it('writes the date in full', () => {
    expect(longDate('2027-12-10')).toBe('10/12/2027');
  });
});

describe('the time of the last update', () => {
  const now = new Date(2026, 11, 10, 9, 0).getTime();
  it('says today, yesterday or the day', () => {
    expect(updatedText(new Date(2026, 11, 10, 8, 31).getTime(), now)).toBe('hoje, 08:31');
    expect(updatedText(new Date(2026, 11, 9, 21, 14).getTime(), now)).toBe('ontem, 21:14');
    expect(updatedText(new Date(2026, 11, 8, 21, 14).getTime(), now)).toBe('08/12, 21:14');
  });
});

describe('the workouts with the watch', () => {
  it('counts them', () => {
    expect(workoutsWithWatchText(5)).toBe('5 nos últimos 7 dias');
    expect(workoutsWithWatchText(0)).toBe('nenhum nos últimos 7 dias');
  });
});

describe('the toast of a sync that did not go through', () => {
  it('says why, and nothing when it worked', () => {
    expect(syncFailureText('offline', 'hoje, 08:31')).toBe(
      'Sem internet agora. Os dados são de hoje, 08:31.',
    );
    expect(syncFailureText('unexpected', null)).toBe(
      'A Garmin respondeu algo que o app não entendeu. Tente de novo mais tarde.',
    );
    expect(syncFailureText('refused', null, false)).toBeNull();
    expect(syncFailureText('ok', null)).toBeNull();
    expect(syncFailureText(null, null)).toBeNull();
  });
});
