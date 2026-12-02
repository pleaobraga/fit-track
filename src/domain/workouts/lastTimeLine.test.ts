import { lastTimeLine as lastTimeLineOf } from './lastTimeLine';

type Reps = { loadGrams: number | null; reps: number | null };

/** Values of a set measured by repetitions. */
const byReps = (values: Reps) => ({ measure: 'reps' as const, seconds: null, ...values });

const lastTimeLine = (current: Reps, last: Reps | null) =>
  lastTimeLineOf(byReps(current), last && byReps(last));

const byTime = (loadGrams: number | null, seconds: number | null) => ({
  measure: 'time' as const,
  loadGrams,
  reps: null,
  seconds,
});

describe('lastTimeLine in the load type of the card', () => {
  const reps12 = { measure: 'reps' as const, reps: 12, seconds: null };

  it('writes and compares the last total as half when the card is per side', () => {
    expect(
      lastTimeLineOf(
        { ...reps12, loadType: 'per_side', loadGrams: 20_000 },
        { ...reps12, loadType: 'total', loadGrams: 35_000 },
      ),
    ).toMatchObject({
      lastText: 'última vez 17,5 kg × 12',
      diffs: [{ field: 'load', direction: 'up', text: '2,5 kg' }],
    });
  });

  it('writes and compares the last side as twice when the card is total', () => {
    expect(
      lastTimeLineOf(
        { ...reps12, loadType: 'total', loadGrams: 40_000 },
        { ...reps12, loadType: 'per_side', loadGrams: 17_500 },
      ),
    ).toMatchObject({
      lastText: 'última vez 35 kg × 12',
      diffs: [{ field: 'load', direction: 'up', text: '5 kg' }],
    });
  });

  it('draws no load arrow when half of the last total is the load on the card', () => {
    const line = lastTimeLineOf(
      { ...reps12, loadType: 'per_side', loadGrams: 8_800 },
      { ...reps12, loadType: 'total', loadGrams: 17_500 },
    );
    expect(line.lastText).toBe('última vez 8,8 kg × 12');
    expect(line.diffs).toEqual([]);
  });

  it('leaves a null load null', () => {
    expect(
      lastTimeLineOf(
        { ...reps12, loadType: 'per_side', loadGrams: 20_000 },
        { ...reps12, loadType: 'total', loadGrams: null },
      ),
    ).toMatchObject({ lastText: 'última vez -- × 12', diffs: [] });
  });

  it('reads a current and a last value without load type as total', () => {
    expect(
      lastTimeLineOf(
        { ...reps12, loadGrams: 40_000 },
        { ...reps12, loadType: 'total', loadGrams: 35_000 },
      ),
    ).toMatchObject({ lastText: 'última vez 35 kg × 12', diffs: [{ text: '5 kg' }] });
    expect(
      lastTimeLineOf(
        { ...reps12, loadType: 'per_side', loadGrams: 20_000 },
        { ...reps12, loadGrams: 35_000 },
      ).lastText,
    ).toBe('última vez 17,5 kg × 12');
  });
});

describe('lastTimeLine', () => {
  it('shows the last time and what went up and down since, load first', () => {
    expect(lastTimeLine({ loadGrams: 67_500, reps: 9 }, { loadGrams: 65_000, reps: 10 })).toEqual({
      lastText: 'última vez 65 kg × 10',
      diffs: [
        { field: 'load', direction: 'up', text: '2,5 kg', spoken: '2,5 kg a mais' },
        { field: 'reps', direction: 'down', text: '1 rep', spoken: '1 repetição a menos' },
      ],
      spoken: 'última vez 65 kg, 10 repetições; hoje 2,5 kg a mais, 1 repetição a menos',
    });
  });

  it('writes reps in the plural from 2', () => {
    expect(
      lastTimeLine({ loadGrams: 65_000, reps: 12 }, { loadGrams: 65_000, reps: 10 }).diffs,
    ).toEqual([{ field: 'reps', direction: 'up', text: '2 reps', spoken: '2 repetições a mais' }]);
  });

  it('writes a load that went down with its unit and a decimal comma', () => {
    expect(
      lastTimeLine({ loadGrams: 60_000, reps: 10 }, { loadGrams: 65_000, reps: 10 }).diffs,
    ).toEqual([{ field: 'load', direction: 'down', text: '5 kg', spoken: '5 kg a menos' }]);
    expect(
      lastTimeLine({ loadGrams: 62_500, reps: 8 }, { loadGrams: 60_000, reps: 8 }).diffs[0]?.text,
    ).toBe('2,5 kg');
  });

  it('has no arrow for a value that did not change', () => {
    expect(lastTimeLine({ loadGrams: 65_000, reps: 10 }, { loadGrams: 65_000, reps: 10 })).toEqual({
      lastText: 'última vez 65 kg × 10',
      diffs: [],
      spoken: 'última vez 65 kg, 10 repetições',
    });
  });

  it('says "--" when there is no equivalent set last time', () => {
    expect(lastTimeLine({ loadGrams: 65_000, reps: 10 }, null)).toEqual({
      lastText: 'última vez --',
      diffs: [],
      spoken: 'sem registro da última vez',
    });
  });

  it('treats a set with neither load nor reps as no record', () => {
    expect(lastTimeLine({ loadGrams: 65_000, reps: 10 }, { loadGrams: null, reps: null })).toEqual(
      lastTimeLine({ loadGrams: 65_000, reps: 10 }, null),
    );
  });

  it('leaves out a value that is missing today', () => {
    expect(
      lastTimeLine({ loadGrams: null, reps: 10 }, { loadGrams: 60_000, reps: 8 }).diffs,
    ).toHaveLength(1);
    expect(
      lastTimeLine({ loadGrams: 60_000, reps: null }, { loadGrams: 60_000, reps: 8 }).diffs,
    ).toEqual([]);
  });

  it('leaves out a value that is missing last time', () => {
    const line = lastTimeLine({ loadGrams: 60_000, reps: 10 }, { loadGrams: null, reps: 8 });
    expect(line.diffs).toEqual([
      { field: 'reps', direction: 'up', text: '2 reps', spoken: '2 repetições a mais' },
    ]);
    expect(line.lastText).toBe('última vez -- × 8');
    expect(line.spoken).toBe(
      'última vez sem carga registrada, 8 repetições; hoje 2 repetições a mais',
    );
  });

  it('says out loud which value was not recorded last time', () => {
    expect(
      lastTimeLine({ loadGrams: 60_000, reps: 10 }, { loadGrams: 60_000, reps: null }).spoken,
    ).toBe('última vez 60 kg, sem repetições registradas');
  });

  describe('by time', () => {
    it('writes the last time of a timed set without a load as just the time', () => {
      expect(lastTimeLineOf(byTime(0, 50), byTime(0, 50))).toEqual({
        lastText: 'última vez 50 s',
        diffs: [],
        spoken: 'última vez 50 segundos',
      });
    });

    it('writes the load of a timed set before its time', () => {
      expect(lastTimeLineOf(byTime(10_000, 50), byTime(10_000, 50))).toEqual({
        lastText: 'última vez 10 kg × 50 s',
        diffs: [],
        spoken: 'última vez 10 kg, 50 segundos',
      });
    });

    it('compares the seconds of two timed sets', () => {
      expect(lastTimeLineOf(byTime(0, 50), byTime(0, 45))).toMatchObject({
        lastText: 'última vez 45 s',
        diffs: [{ field: 'seconds', direction: 'up', text: '5 s', spoken: '5 segundos a mais' }],
      });
      expect(lastTimeLineOf(byTime(0, 44), byTime(0, 45)).diffs).toEqual([
        { field: 'seconds', direction: 'down', text: '1 s', spoken: '1 segundo a menos' },
      ]);
    });

    it('speaks what changed since the last time, load first', () => {
      expect(lastTimeLineOf(byTime(12_500, 55), byTime(10_000, 50)).spoken).toBe(
        'última vez 10 kg, 50 segundos; hoje 2,5 kg a mais, 5 segundos a mais',
      );
    });

    it('writes a time of a minute or more in minutes and seconds', () => {
      expect(lastTimeLineOf(byTime(0, 75), byTime(0, 70))).toMatchObject({
        lastText: 'última vez 1 min 10 s',
        diffs: [{ field: 'seconds', text: '5 s' }],
      });
    });

    it('has no arrow when the seconds did not change', () => {
      expect(lastTimeLineOf(byTime(0, 45), byTime(0, 45)).diffs).toEqual([]);
    });

    it('leaves out the seconds missing today or last time', () => {
      expect(lastTimeLineOf(byTime(0, null), byTime(0, 45)).diffs).toEqual([]);
      expect(lastTimeLineOf(byTime(10_000, 45), byTime(5_000, null))).toMatchObject({
        lastText: 'última vez 5 kg × --',
        spoken: 'última vez 5 kg, sem tempo registrado; hoje 5 kg a mais',
      });
    });

    it('treats a timed set with neither load nor seconds as no record', () => {
      expect(lastTimeLineOf(byTime(0, 45), byTime(null, null))).toEqual(
        lastTimeLineOf(byTime(0, 45), null),
      );
    });
  });

  describe('when the two sets are measured differently', () => {
    it('writes the last time in its own measure and draws no arrow for the reps or seconds', () => {
      const current = byTime(0, 50);
      const lastByReps = byReps({ loadGrams: 0, reps: 10 });
      expect(lastTimeLineOf(current, lastByReps)).toEqual({
        lastText: 'última vez 0 kg × 10',
        diffs: [],
        spoken: 'última vez 0 kg, 10 repetições',
      });
      expect(lastTimeLineOf(byReps({ loadGrams: 0, reps: 12 }), byTime(0, 45))).toEqual({
        lastText: 'última vez 45 s',
        diffs: [],
        spoken: 'última vez 45 segundos',
      });
    });

    it('still compares the load', () => {
      expect(
        lastTimeLineOf(byTime(12_500, 50), byReps({ loadGrams: 10_000, reps: 10 })).diffs,
      ).toEqual([{ field: 'load', direction: 'up', text: '2,5 kg', spoken: '2,5 kg a mais' }]);
      expect(
        lastTimeLineOf(byReps({ loadGrams: 10_000, reps: 10 }), byTime(12_500, 50)).diffs,
      ).toEqual([{ field: 'load', direction: 'down', text: '2,5 kg', spoken: '2,5 kg a menos' }]);
    });
  });
});

describe('lastTimeLine by where the last time comes from', () => {
  const today = { measure: 'reps' as const, loadGrams: 62_500, reps: 10, seconds: null };
  const last = { measure: 'reps' as const, loadGrams: 60_000, reps: 10, seconds: null };

  it('draws the arrows for the last time here, with or without the lead', () => {
    const expected = {
      lastText: 'última vez 60 kg × 10',
      diffs: [{ field: 'load', direction: 'up', text: '2,5 kg' }],
      spoken: 'última vez 60 kg, 10 repetições; hoje 2,5 kg a mais',
    };
    expect(lastTimeLineOf(today, last, 'here')).toMatchObject(expected);
    expect(lastTimeLineOf(today, last)).toMatchObject(expected);
  });

  it('draws no arrow for a reference elsewhere, even with a change', () => {
    expect(lastTimeLineOf(today, last, 'elsewhere')).toMatchObject({
      lastText: 'última vez 60 kg × 10',
      diffs: [],
    });
  });

  it('speaks a reference elsewhere without the comparison', () => {
    expect(lastTimeLineOf(today, last, 'elsewhere').spoken).toBe('última vez 60 kg, 10 repetições');
  });

  it('writes "última vez --" whatever the lead when there is no equivalent set', () => {
    for (const lead of ['here', 'elsewhere', undefined] as const) {
      expect(lastTimeLineOf(today, null, lead)).toEqual({
        lastText: 'última vez --',
        diffs: [],
        spoken: 'sem registro da última vez',
      });
    }
  });

  it('writes a reference elsewhere in the load type of the card', () => {
    expect(
      lastTimeLineOf(
        { measure: 'reps', loadType: 'per_side', loadGrams: 20_000, reps: 12, seconds: null },
        { measure: 'reps', loadType: 'total', loadGrams: 35_000, reps: 12, seconds: null },
        'elsewhere',
      ),
    ).toMatchObject({ lastText: 'última vez 17,5 kg × 12', diffs: [] });
  });

  it('never writes "aqui", a place name or "sem local"', () => {
    for (const lead of ['here', 'elsewhere', undefined] as const) {
      for (const line of [lastTimeLineOf(today, last, lead), lastTimeLineOf(today, null, lead)]) {
        expect(line.lastText).toMatch(/^última vez /);
        for (const text of [line.lastText, line.spoken]) {
          expect(text).not.toContain('aqui');
          expect(text).not.toContain('local');
        }
      }
      expect(lastTimeLineOf(today, last, lead).spoken).toMatch(/^última vez /);
    }
  });
});
