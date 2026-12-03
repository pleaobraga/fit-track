import { loadLineLeft } from './loadLinePlacement';

// All numbers are x in dp from the left edge of the value box. In the card at 360 dp the box is
// 224 wide, the unit column starts at 160 (the number ends there) and "kg" ends near 187.
const NUMBER_END = 160;
const KG_END = 187;

describe('loadLineLeft', () => {
  it('centres the line under a wide number when that stays inside the end of "kg"', () => {
    // "102,5" is 85 wide (centre 117,5); a line 80 wide goes from 77,5 to 157,5.
    expect(
      loadLineLeft({ numberEnd: NUMBER_END, numberWidth: 85, lineWidth: 80, unitEnd: KG_END }),
    ).toBe(77.5);
  });

  it('lines the right edge up with the end of "kg" under a narrow number', () => {
    // "14" is 34 wide (centre 143); a line 100 wide centred there would end at 193 > 187.
    expect(
      loadLineLeft({ numberEnd: NUMBER_END, numberWidth: 34, lineWidth: 100, unitEnd: KG_END }),
    ).toBe(87);
  });

  it('puts the right edge exactly on the end of "kg" when the centred line ends there', () => {
    // centre 143, width 88: left 99, right 187.
    expect(
      loadLineLeft({ numberEnd: NUMBER_END, numberWidth: 34, lineWidth: 88, unitEnd: KG_END }),
    ).toBe(99);
  });

  it('never goes left of the box when the line is wider than the room', () => {
    expect(
      loadLineLeft({ numberEnd: NUMBER_END, numberWidth: 34, lineWidth: 200, unitEnd: KG_END }),
    ).toBe(0);
  });
});
