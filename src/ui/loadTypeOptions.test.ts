import { LOAD_TYPE_OPTIONS, LOAD_TYPE_TITLES } from './loadTypeOptions';

describe('LOAD_TYPE_TITLES', () => {
  it('names each type as the sheet of the choice does', () => {
    expect(LOAD_TYPE_TITLES).toEqual({ total: 'Peso total', per_side: 'Cada lado' });
    for (const option of LOAD_TYPE_OPTIONS) {
      expect(LOAD_TYPE_TITLES[option.value]).toBe(option.label);
    }
  });
});
