import { lastTimeLine } from './lastTimeLine';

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
});
