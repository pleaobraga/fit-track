import { exerciseMenuOptions } from './exerciseMenu';

const NO_SETTINGS = 'nenhum ajuste anotado';

describe('exerciseMenuOptions', () => {
  it('lists the machine settings, the comparison, the swap and the skip, in that order', () => {
    const options = exerciseMenuOptions({
      ended: false,
      canCompare: true,
      comparing: false,
      settingsLine: NO_SETTINGS,
    });
    expect(options.map((option) => option.label)).toEqual([
      'Ajustes do aparelho',
      'Comparar com a última vez',
      'Trocar exercício',
      'Pular exercício',
    ]);
    expect(options.map((option) => option.icon)).toEqual(['adjust', 'history', 'swap', 'skip']);
  });

  it('carries the state of the comparison on its switch only', () => {
    const find = (comparing: boolean, value: string) =>
      exerciseMenuOptions({
        ended: false,
        canCompare: true,
        comparing,
        settingsLine: NO_SETTINGS,
      }).find((option) => option.value === value);
    expect(find(false, 'compare')?.switchValue).toBe(false);
    expect(find(true, 'compare')?.switchValue).toBe(true);
    expect(find(true, 'swap')?.switchValue).toBeUndefined();
    expect(find(true, 'settings')?.switchValue).toBeUndefined();
  });

  it('leaves the comparison out when there is no last time', () => {
    expect(
      exerciseMenuOptions({
        ended: false,
        canCompare: false,
        comparing: false,
        settingsLine: NO_SETTINGS,
      }).map((option) => option.value),
    ).toEqual(['settings', 'swap', 'skip']);
  });

  it('keeps the machine settings and the comparison in an ended workout', () => {
    expect(
      exerciseMenuOptions({
        ended: true,
        canCompare: true,
        comparing: false,
        settingsLine: NO_SETTINGS,
      }).map((option) => option.value),
    ).toEqual(['settings', 'compare']);
  });

  it('keeps only the machine settings in an ended workout with nothing to compare', () => {
    expect(
      exerciseMenuOptions({
        ended: true,
        canCompare: false,
        comparing: false,
        settingsLine: NO_SETTINGS,
      }).map((option) => option.value),
    ).toEqual(['settings']);
  });

  it('writes the summary of the settings under their item', () => {
    const [settings] = exerciseMenuOptions({
      ended: false,
      canCompare: false,
      comparing: false,
      settingsLine: '3 ajustes neste local',
    });
    expect(settings).toMatchObject({
      value: 'settings',
      label: 'Ajustes do aparelho',
      description: '3 ajustes neste local',
    });
  });
});
