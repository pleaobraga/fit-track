import { exerciseMenuOptions } from './exerciseMenu';

const NO_SETTINGS = 'nenhum ajuste anotado';
const NO_NEIGHBOURS = { previousName: null, nextName: null };

describe('exerciseMenuOptions', () => {
  it('lists the machine settings, the comparison, the swap and the skip, in that order', () => {
    const options = exerciseMenuOptions({
      ended: false,
      canCompare: true,
      comparing: false,
      settingsLine: NO_SETTINGS,
      ...NO_NEIGHBOURS,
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
        ...NO_NEIGHBOURS,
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
        ...NO_NEIGHBOURS,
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
        ...NO_NEIGHBOURS,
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
        ...NO_NEIGHBOURS,
      }).map((option) => option.value),
    ).toEqual(['settings']);
  });

  it('writes the summary of the settings under their item', () => {
    const [settings] = exerciseMenuOptions({
      ended: false,
      canCompare: false,
      comparing: false,
      settingsLine: '3 ajustes neste local',
      ...NO_NEIGHBOURS,
    });
    expect(settings).toMatchObject({
      value: 'settings',
      label: 'Ajustes do aparelho',
      description: '3 ajustes neste local',
    });
  });

  describe('previous and next exercise', () => {
    const base = { canCompare: true, comparing: false, settingsLine: NO_SETTINGS };

    it('puts them at the end, after "Pular exercício", previous first', () => {
      const options = exerciseMenuOptions({
        ...base,
        ended: false,
        previousName: 'Remada',
        nextName: 'Voador',
      });
      expect(options.map((option) => option.label)).toEqual([
        'Ajustes do aparelho',
        'Comparar com a última vez',
        'Trocar exercício',
        'Pular exercício',
        'Exercício anterior',
        'Próximo exercício',
      ]);
      expect(options.slice(-2).map((option) => option.icon)).toEqual(['back', 'chevron-right']);
    });

    it('names the target exercise under each, and draws both in the accent colour', () => {
      const options = exerciseMenuOptions({
        ...base,
        ended: false,
        previousName: 'Remada',
        nextName: 'Voador',
      });
      const [previous, next] = options.slice(-2);
      expect(previous).toMatchObject({ value: 'previous', description: 'Remada', accent: true });
      expect(next).toMatchObject({ value: 'next', description: 'Voador', accent: true });
      // The other items are not highlighted.
      expect(options.slice(0, -2).some((option) => option.accent)).toBe(false);
    });

    it('offers each only when there is an exercise on that side', () => {
      const values = (previousName: string | null, nextName: string | null) =>
        exerciseMenuOptions({ ...base, ended: false, previousName, nextName })
          .map((option) => option.value)
          .slice(-2);
      expect(values(null, 'Voador')).toEqual(['skip', 'next']);
      expect(values('Remada', null)).toEqual(['skip', 'previous']);
      expect(values(null, null)).toEqual(['swap', 'skip']);
    });

    it('also shows them in an ended workout, after the items it has', () => {
      expect(
        exerciseMenuOptions({
          ...base,
          ended: true,
          previousName: 'Remada',
          nextName: 'Voador',
        }).map((option) => option.value),
      ).toEqual(['settings', 'compare', 'previous', 'next']);
      expect(
        exerciseMenuOptions({
          ...base,
          canCompare: false,
          ended: true,
          previousName: null,
          nextName: 'Voador',
        }).map((option) => option.value),
      ).toEqual(['settings', 'next']);
    });
  });

  it('offers "Técnica da série" after the machine settings for a work set by repetitions', () => {
    const labels = (techniqueAllowed: boolean) =>
      exerciseMenuOptions({
        ended: false,
        canCompare: false,
        comparing: false,
        settingsLine: NO_SETTINGS,
        ...NO_NEIGHBOURS,
        techniqueAllowed,
      }).map((option) => option.label);
    expect(labels(true).slice(0, 2)).toEqual(['Ajustes do aparelho', 'Técnica da série']);
    expect(labels(false)).not.toContain('Técnica da série');
    expect(labels(true)).not.toContain('Concluir a série aqui');
  });

  it('draws the technique as a yellow flame and the machine settings in aqua (mockup 239)', () => {
    const [settings, technique] = exerciseMenuOptions({
      ended: false,
      canCompare: false,
      comparing: false,
      settingsLine: NO_SETTINGS,
      ...NO_NEIGHBOURS,
      techniqueAllowed: true,
    });
    expect(settings).toMatchObject({ icon: 'adjust', iconTone: 'secondary' });
    expect(technique).toMatchObject({ icon: 'flame', iconTone: 'work' });
  });
});
