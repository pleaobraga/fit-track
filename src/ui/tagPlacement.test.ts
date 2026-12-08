import { TAG_GAP, isCut, nameColumnBeside, tagFitsBeside, wrapsBeside } from './tagPlacement';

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

  it('compares the name as the screen draws it, rounded up to a whole pixel', () => {
    const exact = 300 - TAG_GAP - 70;
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [exact - 0.4], tagWidth: 70 })).toBe(
      true,
    );
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [exact + 0.4], tagWidth: 70 })).toBe(
      false,
    );
    // 221,2 fits a row of 299,5 on paper, but is drawn on 222: with the gap and the tag, 300.
    expect(tagFitsBeside({ rowWidth: 299.5, nameLineWidths: [221.2], tagWidth: 70 })).toBe(false);
  });

  it('sends the tag down when there are no lines to go by', () => {
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [], tagWidth: 70 })).toBe(false);
  });
});

describe('tagFitsBeside with another gap', () => {
  it('counts the gap it is given', () => {
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [220], tagWidth: 70, gap: 8 })).toBe(
      true,
    );
    expect(tagFitsBeside({ rowWidth: 300, nameLineWidths: [220], tagWidth: 70, gap: 12 })).toBe(
      false,
    );
  });
});

describe('nameColumnBeside', () => {
  it('is what the row leaves the name after the gap and the tag', () => {
    expect(nameColumnBeside({ rowWidth: 300, tagWidth: 70 })).toBe(300 - TAG_GAP - 70);
    expect(nameColumnBeside({ rowWidth: 300, tagWidth: 70, gap: 12 })).toBe(218);
  });

  it('is nothing when the tag leaves the name less than half the row', () => {
    expect(nameColumnBeside({ rowWidth: 300, tagWidth: 150 })).toBeUndefined();
    expect(nameColumnBeside({ rowWidth: 300, tagWidth: 142 })).toBe(150);
    expect(nameColumnBeside({ rowWidth: 300, tagWidth: 400 })).toBeUndefined();
  });
});

describe('wrapsBeside (A1, 08/12/2026: "ao lado se couber")', () => {
  it('keeps the tag beside a name that takes its lines in the column beside the tag', () => {
    expect(wrapsBeside({ lineCountBeside: 2, nameLines: 2 })).toBe(true);
    expect(wrapsBeside({ lineCountBeside: 1, nameLines: 2 })).toBe(true);
    expect(wrapsBeside({ lineCountBeside: 3, nameLines: 3 })).toBe(true);
  });

  it('sends the tag down when the name beside it would be cut', () => {
    expect(wrapsBeside({ lineCountBeside: 3, nameLines: 2 })).toBe(false);
  });

  it('sends the tag down until the column beside is measured', () => {
    expect(wrapsBeside({ lineCountBeside: undefined, nameLines: 2 })).toBe(false);
  });
});

describe('isCut', () => {
  it('is not cut before it is measured', () => expect(isCut(undefined, 2)).toBe(false));
  it('is not cut when the lines fit', () => expect(isCut(2, 2)).toBe(false));
  it('is cut when the text takes more lines than it has', () => expect(isCut(3, 2)).toBe(true));
  it('is never cut with no limit', () => expect(isCut(9, undefined)).toBe(false));
});
