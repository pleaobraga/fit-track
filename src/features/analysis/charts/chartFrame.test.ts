import {
  AXIS_WIDTH,
  BAR_FRAME,
  DEFAULT_CHART_WIDTH,
  EDGE,
  LABEL_HEIGHT,
  LABEL_TOP,
  LINE_FRAME,
  activeIndex,
  chartWidth,
  labelBox,
  plotPositions,
  plotY,
  touchTargets,
} from './chartFrame';

describe('chartWidth', () => {
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])(
    'falls back to the default width for %s',
    (measured) => {
      expect(chartWidth(measured)).toBe(DEFAULT_CHART_WIDTH);
    },
  );

  it('keeps a measured width', () => {
    expect(chartWidth(280)).toBe(280);
  });
});

describe('the frames', () => {
  it('keeps the line chart as the drawing has it', () => {
    expect(LINE_FRAME).toEqual({ height: 112, top: 10, bottom: 88, monthsY: 106 });
  });

  it('gives the bar chart a band above the plot for the label', () => {
    expect(BAR_FRAME).toEqual({ height: 109, top: 25, bottom: 91, monthsY: 105 });
    // The band moves the whole drawing down: the plot (66) and the room under it (18) are as before.
    expect(BAR_FRAME.bottom - BAR_FRAME.top).toBe(66);
    expect(BAR_FRAME.monthsY - BAR_FRAME.bottom).toBe(14);
    expect(BAR_FRAME.height - BAR_FRAME.bottom).toBe(18);
  });

  it('puts the label box clear of the tallest possible bar', () => {
    const labelBottom = LABEL_TOP + LABEL_HEIGHT;
    // The tallest bar starts at the top of the plot; its outline reaches 0,9 higher.
    expect(BAR_FRAME.top - 0.9).toBeGreaterThan(labelBottom);
  });
});

describe('plotPositions', () => {
  it('spreads the points from the axis plus the edge to the width minus the edge', () => {
    const { xs, gap } = plotPositions(280, 8);
    expect(xs[0]).toBe(AXIS_WIDTH + EDGE);
    expect(xs[7]).toBe(280 - EDGE);
    expect(gap).toBeCloseTo((280 - EDGE - AXIS_WIDTH - EDGE) / 7);
  });

  it('puts a single point in the middle of the plot, with the whole plot as its space', () => {
    const { xs, gap } = plotPositions(280, 1);
    expect(xs).toEqual([(AXIS_WIDTH + EDGE + 280 - EDGE) / 2]);
    expect(gap).toBe(280 - EDGE - (AXIS_WIDTH + EDGE));
  });

  it('never goes backwards on a width narrower than the margins', () => {
    const { xs, gap } = plotPositions(10, 3);
    expect(xs).toEqual([AXIS_WIDTH + EDGE, AXIS_WIDTH + EDGE, AXIS_WIDTH + EDGE]);
    expect(gap).toBe(0);
  });
});

describe('touchTargets', () => {
  it.each([[1], [2], [8], [50]])(
    'tiles the width for %s marks: no gap, no overlap, inside the chart',
    (count) => {
      const targets = touchTargets(plotPositions(280, count), 280);
      expect(targets).toHaveLength(count);
      targets.forEach((target, index) => {
        expect(target.width).toBeGreaterThanOrEqual(0);
        expect(target.left).toBeGreaterThanOrEqual(0);
        expect(target.left + target.width).toBeLessThanOrEqual(280);
        const next = targets[index + 1];
        if (next) expect(target.left + target.width).toBe(next.left);
      });
    },
  );

  it('centres each target on its point', () => {
    const plot = plotPositions(320, 5);
    const targets = touchTargets(plot, 320);
    const second = targets[1];
    const x = plot.xs[1];
    expect(second && x !== undefined && second.left + second.width / 2).toBeCloseTo(x ?? -1);
  });
});

describe('plotY', () => {
  const frame = LINE_FRAME;

  it('puts the first tick on the bottom and the last on the top', () => {
    expect(plotY(60, [60, 70, 80], frame)).toBe(frame.bottom);
    expect(plotY(80, [60, 70, 80], frame)).toBe(frame.top);
  });

  it('keeps a value above the highest tick or below the lowest inside the plot', () => {
    expect(plotY(95, [60, 70, 80], frame)).toBe(frame.top);
    expect(plotY(10, [60, 70, 80], frame)).toBe(frame.bottom);
  });

  it.each([[[]], [[70]], [[70, 70, 70]]])('does not break with the ticks %j', (ticks) => {
    expect(plotY(70, ticks, frame)).toBe(frame.bottom);
  });

  it('does not return NaN for a value that is not a number', () => {
    expect(plotY(Number.NaN, [0, 5, 10], frame)).toBe(frame.bottom);
  });
});

describe('activeIndex', () => {
  it('keeps a selected index that exists', () => {
    expect(activeIndex(2, 5)).toBe(2);
    expect(activeIndex(0, 1)).toBe(0);
  });

  it.each([null, -1, 5, 9, 1.5, Number.NaN])('treats %s as no selection with 5 marks', (value) => {
    expect(activeIndex(value, 5)).toBeNull();
  });
});

describe('labelBox', () => {
  it('centres the label on its point', () => {
    const box = labelBox('26/11: 75 kg', 150, 320);
    expect(box.x + box.width / 2).toBe(150);
  });

  it('is the 72-point box of the drawing for the label of the drawing', () => {
    expect(labelBox('26/11: 75 kg', 150, 320).width).toBe(72);
  });

  it('stays after the axis on the first point and inside the width on the last', () => {
    const first = labelBox('18/11: 70 kg', AXIS_WIDTH + EDGE, 320);
    expect(first.x).toBe(AXIS_WIDTH);
    const last = labelBox('18/11: 70 kg', 320 - EDGE, 320);
    expect(last.x + last.width).toBe(320);
  });

  it('never starts before 0, even in a chart narrower than the label', () => {
    expect(labelBox('26/11: 75 kg', 20, 50).x).toBe(0);
  });
});
