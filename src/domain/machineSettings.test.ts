import {
  OFFERED_SETTING_NAMES,
  SETTING_NAME_MAX,
  SETTING_VALUE_MAX,
  cleanSettings,
  draftsFor,
  draftsToSettings,
  newDraft,
  settingsSummary,
  settingsWrites,
  shownSettings,
  usesNumericKeyboard,
  type MachineSetting,
  type SettingDraft,
  type ShownSettings,
} from './machineSettings';

const a = { name: 'Altura do banco', value: '4' };
const b = { name: 'Encosto', value: '2' };
const shown = (
  settings: MachineSetting[],
  fromDefault = false,
  leftEmpty = false,
): ShownSettings => ({ settings, fromDefault, leftEmpty });

describe('limits and offered names', () => {
  it('offers the two adjustments of mockup 39', () => {
    expect(OFFERED_SETTING_NAMES).toEqual(['Altura do banco', 'Encosto']);
    expect(SETTING_NAME_MAX).toBe(30);
    expect(SETTING_VALUE_MAX).toBe(20);
  });
});

describe('shownSettings', () => {
  it.each([
    [null, null, [a], shown([a])],
    [null, [b], [a], shown([a])],
    ['p1', [b], [a], shown([b])],
    ['p1', null, [a], shown([a], true)],
    ['p1', [], [a], shown([], false, true)],
    ['p1', null, [], shown([])],
    [null, null, [], shown([])],
  ] as const)('shows, at %s, own %j and default %j, as %j', (placeId, own, defaults, expected) => {
    expect(shownSettings({ placeId, own, defaults })).toEqual(expected);
  });

  it('does not mark the default of a place that has its own list', () => {
    expect(shownSettings({ placeId: 'p1', own: [b], defaults: [a] }).fromDefault).toBe(false);
  });
});

describe('cleanSettings', () => {
  it('cleans names and values and drops a row left without either', () => {
    expect(
      cleanSettings([
        { name: ' Altura do banco ', value: ' furo  3 ' },
        { name: 'Encosto', value: ' ' },
        { name: '', value: '2' },
      ]),
    ).toEqual([{ name: 'Altura do banco', value: 'furo 3' }]);
  });

  it('keeps the order and the repeated names as written', () => {
    expect(cleanSettings([a, b, a])).toEqual([a, b, a]);
  });
});

describe('settingsWrites', () => {
  it.each([
    [null, false, false, [a], { place: null, default: [a] }],
    [null, true, false, [a], { place: null, default: [a] }],
    [null, true, false, [], { place: null, default: [] }],
    [null, true, true, [{ name: 'Encosto', value: ' ' }], { place: null, default: [] }],
    ['p1', false, false, [a], { place: [a], default: [a] }],
    ['p1', true, false, [a], { place: [a], default: null }],
    ['p1', true, true, [a, b], { place: [a, b], default: null }],
    // With no default yet, the list also becomes the default, even when the place already had its own (ruling).
    ['p1', false, true, [a], { place: [a], default: [a] }],
    ['p1', true, false, [], { place: [], default: null }],
    ['p1', false, true, [], { place: [], default: null }],
    ['p1', true, true, [{ name: 'Encosto', value: '  ' }], { place: [], default: null }],
    ['p1', false, false, [], { place: null, default: null }],
    ['p1', false, false, [{ name: '', value: '3' }], { place: null, default: null }],
  ] as const)(
    'writes, at %s with a default %s and an own list %s, %j as %j',
    (placeId, hasDefault, hasOwn, edited, expected) => {
      expect(settingsWrites({ placeId, hasDefault, hasOwn, edited })).toEqual(expected);
    },
  );

  it('writes the cleaned rows, not the ones as typed', () => {
    expect(
      settingsWrites({
        placeId: 'p1',
        hasDefault: false,
        hasOwn: false,
        edited: [
          { name: ' Altura  do banco ', value: ' 4 ' },
          { name: 'Encosto', value: '' },
        ],
      }),
    ).toEqual({ place: [a], default: [a] });
  });
});

describe('draftsFor', () => {
  it('opens the edit mode on the list shown, every row removable with its name fixed', () => {
    const drafts = draftsFor(shown([a, b], true));
    expect(drafts.map((d) => [d.name, d.value])).toEqual([
      ['Altura do banco', '4'],
      ['Encosto', '2'],
    ]);
    expect(drafts.every((d) => d.fixedName && d.removable)).toBe(true);
    expect(new Set(drafts.map((d) => d.key)).size).toBe(2);
  });

  it('keeps a repeated name in two rows with two keys', () => {
    const drafts = draftsFor(shown([a, b, a]));
    expect(drafts).toHaveLength(3);
    expect(new Set(drafts.map((d) => d.key)).size).toBe(3);
  });

  it.each([
    ['nothing noted', shown([])],
    ['a place left empty', shown([], false, true)],
  ])(
    'offers "Altura do banco" and "Encosto", not removable, and a blank row of its own with %s',
    (_label, value) => {
      const drafts = draftsFor(value);
      expect(drafts.map((d) => d.name)).toEqual(['Altura do banco', 'Encosto', '']);
      expect(drafts.map((d) => d.fixedName)).toEqual([true, true, false]);
      expect(drafts.map((d) => d.removable)).toEqual([false, false, true]);
      expect(drafts.map((d) => d.value)).toEqual(['', '', '']);
      expect(new Set(drafts.map((d) => d.key)).size).toBe(3);
    },
  );
});

describe('newDraft', () => {
  const row = (key: string): SettingDraft => ({
    key,
    name: '',
    value: '',
    fixedName: false,
    removable: true,
  });

  it('gives each new row a key no other row has', () => {
    const drafts = [row('s0'), row('s2')];
    const made = newDraft(drafts);
    expect(drafts.map((d) => d.key)).not.toContain(made.key);
  });

  it('gives a key even to the first row of an empty list', () => {
    expect(newDraft([]).key).not.toBe('');
  });

  it('makes a blank row with a field for the name, removable', () => {
    expect(newDraft([row('s0')])).toMatchObject({
      name: '',
      value: '',
      fixedName: false,
      removable: true,
    });
  });

  it('keeps giving different keys as rows pile up', () => {
    let drafts = draftsFor(shown([]));
    for (let i = 0; i < 5; i += 1) drafts = [...drafts, newDraft(drafts)];
    expect(new Set(drafts.map((d) => d.key)).size).toBe(drafts.length);
  });
});

describe('draftsToSettings', () => {
  it('turns the rows into settings', () => {
    expect(
      draftsToSettings([
        { key: 's0', name: 'Pegada', value: 'neutra', fixedName: false, removable: true },
      ]),
    ).toEqual([{ name: 'Pegada', value: 'neutra' }]);
  });

  it('drops the rows left blank, such as the offered ones', () => {
    expect(draftsToSettings(draftsFor(shown([])))).toEqual([]);
  });

  it('cleans what was typed', () => {
    const drafts = draftsFor(shown([]));
    const typed = drafts.map((d, i) =>
      i === 0
        ? { ...d, value: ' furo  3 ' }
        : i === 2
          ? { ...d, name: ' Pegada ', value: 'larga' }
          : d,
    );
    expect(draftsToSettings(typed)).toEqual([
      { name: 'Altura do banco', value: 'furo 3' },
      { name: 'Pegada', value: 'larga' },
    ]);
  });
});

describe('settingsSummary', () => {
  it.each([
    [shown([a, b, a]), true, '3 ajustes neste local'],
    [shown([a]), true, '1 ajuste neste local'],
    [shown([a, b], true), true, '2 ajustes do padrão'],
    [shown([a], true), true, '1 ajuste do padrão'],
    [shown([a, b]), false, '2 ajustes'],
    [shown([a]), false, '1 ajuste'],
    [shown([]), true, 'nenhum ajuste anotado'],
    [shown([]), false, 'nenhum ajuste anotado'],
    [shown([], false, true), true, 'nenhum ajuste neste local'],
  ] as const)('sums up %j (at a place: %s) as %s', (value, atPlace, text) => {
    expect(settingsSummary(value, atPlace)).toBe(text);
  });
});

describe('usesNumericKeyboard', () => {
  it('is true for the two offered names, however they are written', () => {
    for (const name of OFFERED_SETTING_NAMES) expect(usesNumericKeyboard(name)).toBe(true);
    expect(usesNumericKeyboard('  ENCOSTO ')).toBe(true);
    expect(usesNumericKeyboard('altura   do banco')).toBe(true);
  });

  it('is false for any other name, and for none', () => {
    expect(usesNumericKeyboard('Pino')).toBe(false);
    expect(usesNumericKeyboard('')).toBe(false);
    expect(usesNumericKeyboard('Encosto alto')).toBe(false);
  });
});
