import { TAG_GAP, tagFitsBeside } from './tagPlacement';

describe('tagFitsBeside', () => {
  it('puts the tag beside a one-line name that leaves room for the gap and the tag', () => {
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [120], tagWidth: 70 })).toBe(true);
  });

  it('sends the tag down when the name leaves no room for it', () => {
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [230], tagWidth: 70 })).toBe(false);
  });

  it('sends the tag down when the name takes two lines', () => {
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [300, 40], tagWidth: 70 })).toBe(false);
  });

  it('counts the gap: the tag fits only when name, gap and tag add up to the row', () => {
    const exact = 300 - TAG_GAP - 70;
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [exact], tagWidth: 70 })).toBe(true);
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [exact + 1], tagWidth: 70 })).toBe(false);
  });

  it('sends the tag down when there are no lines to go by', () => {
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [], tagWidth: 70 })).toBe(false);
  });
});
