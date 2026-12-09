import { CSV_HEADER, csvFileName, csvTable, toCsv } from './csv';
import type { ExerciseSession, SessionSet } from './evolution';
import { bench, repsSet } from './testing/benchSessions';

const HEADER = [
  'data',
  'ficha',
  'variacao',
  'local',
  'posicao_no_treino',
  'exercicio',
  'serie',
  'tipo',
  'carga_kg',
  'tipo_carga',
  'repeticoes',
  'tempo_s',
  'tecnica',
  'parte',
  'extra',
];

function session(overrides: Partial<ExerciseSession>, sets: SessionSet[]): ExerciseSession {
  return {
    workoutId: 'w-x',
    date: '2026-11-26',
    startedAt: new Date(2026, 10, 26, 18, 0).getTime(),
    title: 'Ficha A, Foco peito',
    titleParts: { name: 'Ficha A', variation: 'Foco peito' },
    placeId: null,
    placeName: null,
    routineName: 'Ficha A',
    variationLabel: 'Foco peito',
    position: 1,
    sets,
    ...overrides,
  };
}

describe('csvTable', () => {
  it('has the header of the approved columns', () => {
    expect(CSV_HEADER).toEqual(HEADER);
    expect(csvTable([], 'Supino reto')).toEqual([HEADER]);
  });

  it('writes one row per done set with its kind, numbered in list order', () => {
    const table = csvTable(bench.slice(-1), 'Supino reto');
    expect(table[0]).toEqual(HEADER);
    expect(table.slice(1)).toEqual([
      [
        '26/11/2026',
        'Ficha A',
        'Foco peito',
        'sem local',
        '1',
        'Supino reto',
        '1',
        'aquecimento',
        '40',
        'total',
        '12',
        '',
        '',
        '',
        '',
      ],
      [
        '26/11/2026',
        'Ficha A',
        'Foco peito',
        'sem local',
        '1',
        'Supino reto',
        '2',
        'trabalho',
        '70',
        'total',
        '10',
        '',
        '',
        '',
        '',
      ],
      [
        '26/11/2026',
        'Ficha A',
        'Foco peito',
        'sem local',
        '1',
        'Supino reto',
        '3',
        'trabalho',
        '75',
        'total',
        '8',
        '',
        '',
        '',
        '',
      ],
    ]);
  });

  it('lists the newest workout first', () => {
    const table = csvTable(bench, 'Supino reto');
    const dates = table.slice(1).map((row) => row[0]);
    expect(dates[0]).toBe('26/11/2026');
    expect(dates[dates.length - 1]).toBe('29/09/2026');
    expect(table).toHaveLength(1 + bench.length * 3); // header, then 3 done sets in each workout
    const firstOfEach = table.slice(1).filter((row) => row[6] === '1');
    expect(firstOfEach.map((row) => row[0])).toEqual([
      '26/11/2026',
      '18/11/2026',
      '11/11/2026',
      '03/11/2026',
      '20/10/2026',
      '13/10/2026',
      '06/10/2026',
      '29/09/2026',
    ]);
  });

  it('writes the variation as stored in the workout and the position it was done in', () => {
    const table = csvTable(
      [session({ variationLabel: 'A1', position: 3 }, [repsSet(0, 1, 'work', 50, 10)])],
      'Supino reto',
    );
    expect(table[1]?.slice(0, 6)).toEqual([
      '26/11/2026',
      'Ficha A',
      'A1',
      'sem local',
      '3',
      'Supino reto',
    ]);
  });

  it('writes the place of each workout, "sem local" for one without', () => {
    const table = csvTable(
      [
        session({ placeId: 'p-1', placeName: 'Smart Fit Centro' }, [repsSet(0, 1, 'work', 50, 10)]),
        session({ startedAt: 1 }, [repsSet(0, 1, 'work', 50, 10)]),
      ],
      'Supino reto',
    );
    expect(table.slice(1).map((row) => row[3])).toEqual(['Smart Fit Centro', 'sem local']);
  });

  it('keeps a place name that starts like a formula as text', () => {
    const table = csvTable(
      [session({ placeId: 'p-1', placeName: '=Academia' }, [repsSet(0, 1, 'work', 50, 10)])],
      'Supino reto',
    );
    expect(table[1]?.[3]).toBe("'=Academia");
  });

  it('writes a timed set with its seconds and no reps', () => {
    const timed: SessionSet = {
      kind: 'work',
      measure: 'time',
      loadGrams: 0,
      reps: null,
      seconds: 50,
      completedAt: 1,
      loadType: 'total',
    };
    const table = csvTable([session({}, [timed])], 'Prancha');
    expect(table[1]).toEqual([
      '26/11/2026',
      'Ficha A',
      'Foco peito',
      'sem local',
      '1',
      'Prancha',
      '1',
      'trabalho',
      '0',
      'total',
      '',
      '50',
      '',
      '',
      '',
    ]);
  });

  it('writes 72,5 with a decimal comma', () => {
    const table = csvTable([session({}, [repsSet(0, 1, 'work', 72.5, 6)])], 'Supino reto');
    expect(table[1]?.[8]).toBe('72,5');
  });

  it('writes the load as recorded and how it was recorded', () => {
    const table = csvTable(
      [
        session({}, [
          repsSet(0, 1, 'work', 20, 10, 'per_side'),
          repsSet(0, 2, 'work', 40, 10, 'total'),
        ]),
      ],
      'Supino reto',
    );
    expect(table[1]?.slice(8, 10)).toEqual(['20', 'cada_lado']);
    expect(table[2]?.slice(8, 10)).toEqual(['40', 'total']);
  });

  it('keeps a text that starts like a formula as text with a leading quote character', () => {
    const table = csvTable(
      [
        session({ routineName: '=SOMA(A1)', variationLabel: '-1' }, [
          repsSet(0, 1, 'work', 50, 10),
        ]),
      ],
      '@cmd',
    );
    expect(table[1]?.[1]).toBe("'=SOMA(A1)");
    expect(table[1]?.[2]).toBe("'-1");
    expect(table[1]?.[5]).toBe("'@cmd");
    expect(
      csvTable([session({ routineName: '+55' }, [repsSet(0, 1, 'work', 50, 10)])], 'X')[1]?.[1],
    ).toBe("'+55");
  });

  it('leaves a text with a formula character in the middle as it is', () => {
    const table = csvTable(
      [session({ routineName: 'Ficha A-B = 1' }, [repsSet(0, 1, 'work', 50, 10)])],
      'Supino',
    );
    expect(table[1]?.[1]).toBe('Ficha A-B = 1');
  });
});

describe('toCsv', () => {
  it('starts with the BOM, separates by semicolon, quotes when needed and ends rows with CRLF', () => {
    expect(
      toCsv([
        ['a;b', 'diz "oi"', 'x'],
        ['linha\nnova', 'Ação', ''],
      ]),
    ).toBe('\uFEFF"a;b";"diz ""oi""";x\r\n"linha\nnova";Ação;\r\n');
  });

  it('quotes a field with a carriage return', () => {
    expect(toCsv([['a\rb']])).toBe('\uFEFF"a\rb"\r\n');
  });

  it('writes only the BOM for an empty table', () => {
    expect(toCsv([])).toBe('\uFEFF');
  });

  it('does not quote a decimal comma', () => {
    expect(toCsv([['72,5']])).toBe('\uFEFF72,5\r\n');
  });
});

describe('csvFileName', () => {
  it('lowers the case, drops accents and joins with hyphens', () => {
    expect(csvFileName('Supino reto', '2026-12-01')).toBe('supino-reto-2026-12-01.csv');
    expect(csvFileName('Elevação lateral (máquina) 45°', '2026-12-01')).toBe(
      'elevacao-lateral-maquina-45-2026-12-01.csv',
    );
  });

  it('falls back to "exercicio" when nothing is left', () => {
    expect(csvFileName('***', '2026-12-01')).toBe('exercicio-2026-12-01.csv');
  });

  it('keeps path characters out of the name', () => {
    expect(csvFileName('../Rosca/direta\\', '2026-12-01')).toBe('rosca-direta-2026-12-01.csv');
  });
});

describe('csvTable with techniques', () => {
  const part = (kg: number, reps: number) => ({
    plannedLoadGrams: null,
    plannedReps: null,
    loadGrams: kg * 1000,
    reps,
    completedAt: 1,
    note: null,
  });
  const drop: SessionSet = {
    kind: 'work',
    measure: 'reps',
    loadGrams: 47600,
    reps: 19,
    seconds: null,
    completedAt: 2,
    loadType: 'total',
    technique: {
      parts: {
        kind: 'drop_set',
        pauseSeconds: null,
        items: [part(47.6, 8), part(37.6, 6), part(27.6, 5)],
      },
      extras: [{ kind: 'partials', plannedAmount: null, amount: 2 }],
      ways: [],
    },
  };

  it('writes a plain set with the three empty and a drop set as one row per part', () => {
    const table = csvTable([session({}, [repsSet(0, 1, 'work', 70, 10), drop])], 'Supino reto');
    const tail = (row: string[] | undefined) => row?.slice(6);
    expect(tail(table[1])).toEqual(['1', 'trabalho', '70', 'total', '10', '', '', '', '']);
    expect(table.slice(2).map(tail)).toEqual([
      ['2', 'trabalho', '47,6', 'total', '8', '', 'drop set', '1', ''],
      ['2', 'trabalho', '37,6', 'total', '6', '', 'drop set', '2', ''],
      ['2', 'trabalho', '27,6', 'total', '5', '', 'drop set', '3', '2 parciais'],
    ]);
  });
});
