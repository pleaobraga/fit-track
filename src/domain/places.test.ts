import {
  NO_PLACE_KEY,
  NO_PLACE_LABEL,
  PLACE_NAME_EMPTY,
  PLACE_NAME_MAX,
  PLACE_NAME_TAKEN,
  placeIdOf,
  placeKey,
  placeLabel,
  placeNameError,
  workoutCountLine,
} from './places';

describe('place constants', () => {
  it('names the choice "Sem local", with a key no UUID can have', () => {
    expect(NO_PLACE_LABEL).toBe('Sem local');
    expect(NO_PLACE_KEY).toBe('none');
    expect(PLACE_NAME_MAX).toBe(40);
  });
});

describe('placeLabel', () => {
  it('is the name of the place', () => {
    expect(placeLabel('Smart Fit Centro')).toBe('Smart Fit Centro');
  });

  it('is "Sem local" without a name, in the place of a name (mockup 189, option 1)', () => {
    expect(placeLabel(null)).toBe('Sem local');
  });
});

describe('placeKey and placeIdOf', () => {
  it('gives NO_PLACE_KEY for no place', () => {
    expect(placeKey(null)).toBe(NO_PLACE_KEY);
  });

  it('gives the id itself for a place', () => {
    expect(placeKey('p1')).toBe('p1');
  });

  it('turns a key back into the id', () => {
    expect(placeIdOf(placeKey('p1'))).toBe('p1');
  });

  it('turns NO_PLACE_KEY back into null', () => {
    expect(placeIdOf(NO_PLACE_KEY)).toBeNull();
    expect(placeIdOf(placeKey(null))).toBeNull();
  });
});

describe('placeNameError', () => {
  it.each([
    ['', [], PLACE_NAME_EMPTY],
    ['   ', ['Smart Fit Centro'], PLACE_NAME_EMPTY],
    [' smart fit  CENTRO ', ['Smart Fit Centro'], PLACE_NAME_TAKEN],
    ['Smárt Fit Centro', ['Smart Fit Centro'], PLACE_NAME_TAKEN],
    ['Bluefit Savassi', ['Smart Fit Centro'], null],
    ['Bluefit Savassi', [], null],
  ] as const)('judges the name %j against %j', (name, taken, expected) => {
    expect(placeNameError(name, taken)).toBe(expected);
  });

  it('writes the messages the user approved', () => {
    expect(PLACE_NAME_EMPTY).toBe('Informe o nome do local.');
    expect(PLACE_NAME_TAKEN).toBe('Já existe um local com esse nome.');
  });
});

describe('workoutCountLine', () => {
  it('says the count and the date of the last workout', () => {
    expect(workoutCountLine(12, '2026-11-30')).toBe('12 treinos · último em 30/11');
    expect(workoutCountLine(1, '2026-11-24')).toBe('1 treino · último em 24/11');
  });

  it('says no workout', () => {
    expect(workoutCountLine(0, null)).toBe('nenhum treino');
  });
});
