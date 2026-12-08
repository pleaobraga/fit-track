import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { BarChart } from './BarChart';
import { BAR_FRAME, DEFAULT_CHART_WIDTH } from './chartFrame';
import { flatStyle, layOut, marksOf, numberProp, paint, propOf, svgText } from './chartTestHelpers';
import { LineChart } from './LineChart';

// Work in kilograms; the 4th and 7th are hollow, as in the drawing.
const VALUES = [1000, 1100, 900, 700, 1100, 1050, 800, 1300];
const MONTHS = ['set', null, null, 'out', null, null, 'nov', null];

function setup(overrides: Partial<React.ComponentProps<typeof BarChart>> = {}) {
  const onSelect = jest.fn();
  const props = {
    marks: marksOf(VALUES, [3, 6]),
    ticks: [0, 700, 1400],
    formatTick: (value: number) => String(value),
    months: MONTHS,
    selected: null,
    onSelect,
    ...overrides,
  };
  return { onSelect, props, ui: <BarChart {...props} /> };
}

/** The numbers after each command of a bar's path: `M x base V top a r r 0 0 1 r -r h w a ...`. */
function barOf(index: number): { left: number; width: number; top: number; radius: number } {
  const d = String(propOf(`bar-shape-${index}`, 'd'));
  const match = /^M([\d.]+) ([\d.]+)V([\d.]+)a([\d.]+) /.exec(d);
  const widthMatch = /h([\d.]+)a/.exec(d);
  if (!match || !widthMatch) throw new Error(`unexpected path: ${d}`);
  const radius = Number(match[4]);
  return {
    left: Number(match[1]),
    width: Number(widthMatch[1]) + 2 * radius,
    top: Number(match[3]) - radius,
    radius,
  };
}

describe('BarChart', () => {
  it('gives every mark a touch target labelled with its value, and reports the press', async () => {
    const { ui, onSelect } = setup();
    await render(ui);
    expect(screen.getAllByRole('button')).toHaveLength(8);
    const button = screen.getByRole('button', { name: '26/11: 1300 kg' });
    expect(button).toBe(screen.getByTestId('bar-mark-7'));
    await fireEvent.press(button);
    expect(onSelect).toHaveBeenCalledWith(7);
  });

  it('clears the selection on a second press', async () => {
    const { ui, onSelect } = setup({ selected: 7 });
    await render(ui);
    expect(screen.getByTestId('bar-mark-7').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('bar-mark-6').props.accessibilityState).toEqual({ selected: false });
    await fireEvent.press(screen.getByTestId('bar-mark-7'));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('shows the label of the selected mark only', async () => {
    const { props } = setup();
    const { rerender } = await render(<BarChart {...props} />);
    expect(screen.queryByTestId('bar-label')).toBeNull();
    await rerender(<BarChart {...props} selected={7} />);
    expect(screen.getAllByTestId('bar-label')).toHaveLength(1);
    expect(svgText('bar-label')).toBe('26/11: 1300 kg');
    expect(propOf('bar-label-box', 'fill')).toEqual(paint(colors.surface2));
    expect(propOf('bar-label-box', 'rx')).toBe(6);
    expect(propOf('bar-label-box', 'height')).toBe(21);
    expect(propOf('bar-label', 'fill')).toEqual(paint(colors.text));
  });

  it('keeps the tallest bar, hollow or not, out from under the label of the selection', async () => {
    const { props } = setup({ marks: marksOf([1400, 700], [0]), months: [null, null] });
    const { rerender } = await render(<BarChart {...props} selected={0} />);
    const labelBottom = numberProp('bar-label-box', 'y') + numberProp('bar-label-box', 'height');
    // Half of the outline of a hollow bar is drawn above the top of its path.
    const tallest = barOf(0).top - (propOf('bar-shape-0', 'strokeWidth') as number) / 2;
    expect(tallest).toBeGreaterThan(labelBottom);
    // The same for a bar that overshoots the highest tick, and a full one.
    await rerender(<BarChart {...props} marks={marksOf([9000, 700])} selected={0} />);
    expect(barOf(0).top).toBeGreaterThan(labelBottom);
  });

  it('reads a hollow mark as done outside the usual position', async () => {
    const { ui } = setup();
    await render(ui);
    expect(screen.getByTestId('bar-mark-3').props.accessibilityLabel).toBe(
      '22/11: 700 kg, feito em 3º, fora da posição de sempre',
    );
    expect(screen.getByTestId('bar-mark-2').props.accessibilityLabel).toBe('21/11: 900 kg');
    // Hollow: only the outline, 1.8 thick; full: the accent inside and no outline.
    expect(propOf('bar-shape-3', 'stroke')).toEqual(paint(colors.accent));
    expect(propOf('bar-shape-3', 'strokeWidth')).toBe(1.8);
    expect(propOf('bar-shape-3', 'fill')).not.toEqual(paint(colors.accent));
    expect(propOf('bar-shape-2', 'fill')).toEqual(paint(colors.accent));
    expect(propOf('bar-shape-2', 'stroke')).toBeUndefined();
  });

  it('draws the bars as the drawing does: 18 wide, rounded on top, sitting on the base line', async () => {
    const { ui } = setup({ marks: marksOf([1400, 700]), months: [null, null] });
    await render(ui);
    await layOut('bar-chart', 280);
    expect(propOf('bar-shape-0', 'd')).toBe('M31 91V29a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4V91z');
    const second = barOf(1);
    expect(second.top).toBeCloseTo(58);
    expect(second.width).toBe(18);
    expect(propOf('bar-baseline', 'stroke')).toEqual(paint(colors.line2));
    expect(propOf('bar-baseline', 'y1')).toBe(BAR_FRAME.bottom);
  });

  it('narrows the bars to 0.6 of the space between points when it is smaller than 18', async () => {
    const values = Array.from({ length: 20 }, () => 700);
    const { ui } = setup({ marks: marksOf(values), months: values.map(() => null) });
    await render(ui);
    await layOut('bar-chart', 280);
    expect(barOf(0).width).toBeCloseTo(0.6 * (228 / 19), 5);
  });

  it('draws the grid with the ticks written by the caller, and the months only where given', async () => {
    const { ui } = setup({ formatTick: (value) => `${value} kg` });
    await render(ui);
    ['bar-grid-0', 'bar-grid-1', 'bar-grid-2'].forEach((id) => {
      expect(propOf(id, 'stroke')).toEqual(paint(colors.line1));
      expect(propOf(id, 'x1')).toBe(28);
    });
    expect(propOf('bar-grid-1', 'y1')).toBe(58);
    expect(propOf('bar-grid-2', 'y1')).toBe(BAR_FRAME.top);
    expect(svgText('bar-tick-0')).toBe('0 kg');
    expect(svgText('bar-tick-2')).toBe('1400 kg');
    expect(propOf('bar-tick-1', 'fill')).toEqual(paint(colors.textMuted));
    expect(svgText('bar-month-3')).toBe('out');
    expect(screen.queryByTestId('bar-month-1')).toBeNull();
    expect(propOf('bar-month-0', 'y')).toEqual([BAR_FRAME.monthsY]);
  });

  it('draws a zero bar with no height and keeps its touch target', async () => {
    const { ui, onSelect } = setup({ marks: marksOf([1000, 0, 800]), months: [null, null, null] });
    await render(ui);
    expect(screen.getByTestId('bar-shape-0')).toBeTruthy();
    expect(screen.queryByTestId('bar-shape-1')).toBeNull();
    expect(screen.getByTestId('bar-shape-2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bar-mark-1'));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('draws one bar in the middle, and nothing without marks', async () => {
    const { props } = setup();
    const { rerender } = await render(
      <BarChart {...props} marks={marksOf([700])} months={['set']} />,
    );
    await layOut('bar-chart', 280);
    const only = barOf(0);
    expect(only.left + only.width / 2).toBe((28 + 12 + 280 - 12) / 2);
    expect(only.width).toBe(18);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await rerender(<BarChart {...props} marks={[]} months={[]} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('places the points of both charts at the same x', async () => {
    const marks = marksOf(VALUES);
    await render(
      <>
        <LineChart
          marks={marks}
          ticks={[60, 70, 80]}
          formatTick={String}
          months={[]}
          selected={null}
          onSelect={jest.fn()}
        />
        <BarChart
          marks={marks}
          ticks={[0, 700, 1400]}
          formatTick={String}
          months={[]}
          selected={null}
          onSelect={jest.fn()}
        />
      </>,
    );
    for (const width of [DEFAULT_CHART_WIDTH, 250]) {
      await layOut('line-chart', width);
      await layOut('bar-chart', width);
      marks.forEach((_, index) => {
        const line = flatStyle(`line-mark-${index}`);
        const bar = flatStyle(`bar-mark-${index}`);
        expect(bar.left).toBe(line.left);
        expect(bar.width).toBe(line.width);
        const shape = barOf(index);
        // The path is written in hundredths of a point.
        expect(shape.left + shape.width / 2).toBeCloseTo(
          numberProp(`line-point-${index}`, 'cx'),
          1,
        );
      });
    }
  });

  it('uses the width given by the layout', async () => {
    const { ui } = setup();
    await render(ui);
    expect(propOf('bar-svg', 'width')).toBe(DEFAULT_CHART_WIDTH);
    await layOut('bar-chart', 200);
    expect(propOf('bar-svg', 'width')).toBe(200);
    expect(propOf('bar-svg', 'height')).toBe(BAR_FRAME.height);
    const last = barOf(7);
    expect(last.left + last.width / 2).toBeCloseTo(188, 1);
    expect(propOf('bar-baseline', 'x2')).toBe(200);
    const target = flatStyle('bar-mark-7');
    expect(Number(target.left) + Number(target.width)).toBeLessThanOrEqual(200);
  });

  it('falls back to the default width when the layout says 0', async () => {
    const { ui } = setup();
    await render(ui);
    await layOut('bar-chart', 0);
    expect(propOf('bar-svg', 'width')).toBe(DEFAULT_CHART_WIDTH);
  });

  it.each([
    ['one tick', [0]],
    ['equal ticks', [500, 500, 500]],
    ['no ticks', []],
  ])('draws no bar of any height for %s, without NaN', async (_name, ticks) => {
    const { ui } = setup({ ticks });
    await render(ui);
    expect(screen.getAllByRole('button')).toHaveLength(8);
    expect(screen.queryByTestId('bar-shape-0')).toBeNull();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/NaN|Infinity/);
  });

  it('keeps a bar above the highest tick inside the plot and a bar below the lowest out', async () => {
    const { ui } = setup({ marks: marksOf([5000, 700, 100]), ticks: [200, 700, 1400], months: [] });
    await render(ui);
    expect(barOf(0).top).toBe(BAR_FRAME.top);
    expect(screen.queryByTestId('bar-shape-2')).toBeNull();
    expect(barOf(1).top).toBeCloseTo(BAR_FRAME.bottom - ((700 - 200) / 1200) * 66, 5);
  });

  it('keeps the touch targets side by side and the bars narrow and valid with 50 marks', async () => {
    const values = Array.from({ length: 50 }, (_, index) => 100 + index * 20);
    const months = values.map((_, index) => (index === 0 ? 'set' : index === 25 ? 'out' : null));
    const { ui } = setup({ marks: marksOf(values), months });
    await render(ui);
    await layOut('bar-chart', 280);
    expect(screen.getAllByRole('button')).toHaveLength(50);
    for (let index = 0; index < 49; index += 1) {
      const current = flatStyle(`bar-mark-${index}`);
      const next = flatStyle(`bar-mark-${index + 1}`);
      expect(Number(current.left) + Number(current.width)).toBeCloseTo(Number(next.left), 9);
    }
    const bar = barOf(10);
    expect(bar.width).toBeCloseTo(0.6 * (228 / 49), 1);
    expect(bar.radius).toBeLessThanOrEqual(bar.width / 2);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/NaN|Infinity/);
    expect(screen.getAllByTestId(/^bar-month-/)).toHaveLength(2);
  });

  it.each([
    ['first', 0],
    ['last', 7],
  ])('keeps the label of the %s bar inside the chart', async (_name, index) => {
    const { ui } = setup({ selected: index });
    await render(ui);
    await layOut('bar-chart', 280);
    const x = numberProp('bar-label-box', 'x');
    const width = numberProp('bar-label-box', 'width');
    expect(x).toBeGreaterThanOrEqual(28);
    expect(x + width).toBeLessThanOrEqual(280);
  });

  describe('with slices (mockup 200)', () => {
    const A = '#38BDF8';
    const B = '#F2B824';
    // Ficha B on 24/11: Costas 4.405 kg under Bíceps 1.107 kg; ticks of 6.000 kg over 66 dp.
    const stacked = (value: number, slices: number[]) => ({
      value,
      hollow: false,
      label: `${value} kg`,
      spoken: `${value} kg`,
      slices: slices.map((part, index) => ({ value: part, color: index === 0 ? A : B })),
    });
    const y = (value: number) => BAR_FRAME.bottom - (value / 6000) * 66;
    const numbers = (id: string) => (String(propOf(id, 'd')).match(/-?[\d.]+/g) ?? []).map(Number);

    it('stacks the slices from the base, 1,5 apart, only the top one rounded', async () => {
      await render(
        <BarChart
          marks={[stacked(5512, [4405, 1107])]}
          ticks={[0, 3000, 6000]}
          formatTick={String}
          months={['24/11']}
          selected={null}
          onSelect={jest.fn()}
        />,
      );
      await layOut('bar-chart', 280);
      expect(screen.queryByTestId('bar-shape-0')).toBeNull();
      expect(propOf('bar-slice-0-0', 'fill')).toEqual(paint(A));
      expect(propOf('bar-slice-0-1', 'fill')).toEqual(paint(B));
      // The bottom slice is square: from the base up to its value.
      const bottom = String(propOf('bar-slice-0-0', 'd'));
      expect(bottom).not.toMatch(/a/);
      const [, base, top] = numbers('bar-slice-0-0');
      expect(base).toBe(BAR_FRAME.bottom);
      expect(top).toBeCloseTo(y(4405), 1);
      // The top slice starts 1,5 above it and ends at the total, rounded on top.
      const upper = String(propOf('bar-slice-0-1', 'd'));
      expect(upper).toMatch(/a4 4 /);
      const [, upperBase, upperTop] = numbers('bar-slice-0-1');
      expect(upperBase).toBeCloseTo(y(4405) - 1.5, 1);
      expect(upperTop).toBeCloseTo(y(5512) + 4, 1);
    });

    it('draws a mark without slices as one bar, and skips empty slices', async () => {
      await render(
        <BarChart
          marks={[stacked(1000, [1000, 0]), { ...stacked(800, []), slices: undefined }]}
          ticks={[0, 3000, 6000]}
          formatTick={String}
          months={[null, null]}
          selected={null}
          onSelect={jest.fn()}
        />,
      );
      expect(screen.getByTestId('bar-slice-0-0')).toBeTruthy();
      expect(screen.queryByTestId('bar-slice-0-1')).toBeNull();
      // Alone, the slice is the top one: rounded.
      expect(String(propOf('bar-slice-0-0', 'd'))).toMatch(/a4 4 /);
      expect(screen.getByTestId('bar-shape-1')).toBeTruthy();
    });

    it('dims the bars that are not selected when asked to', async () => {
      const props = {
        marks: [stacked(5512, [4405, 1107]), stacked(5679, [4490, 1189])],
        ticks: [0, 3000, 6000],
        formatTick: String,
        months: [null, null],
        onSelect: jest.fn(),
      };
      const { rerender } = await render(<BarChart {...props} selected={1} dimOthers />);
      expect(propOf('bar-slice-0-0', 'opacity')).toBe(0.55);
      expect(propOf('bar-slice-0-1', 'opacity')).toBe(0.55);
      expect(propOf('bar-slice-1-0', 'opacity')).toBe(1);
      await rerender(<BarChart {...props} selected={null} dimOthers />);
      expect(propOf('bar-slice-0-0', 'opacity')).toBe(1);
      await rerender(<BarChart {...props} selected={1} />);
      expect(propOf('bar-slice-0-0', 'opacity')).toBe(1);
    });
  });

  it.each([[8], [99], [-1]])(
    'treats the selected index %s, outside the marks, as no selection',
    async (selected) => {
      const { ui } = setup({ selected });
      await render(ui);
      expect(screen.queryByTestId('bar-label')).toBeNull();
      screen.getAllByRole('button').forEach((button) => {
        expect(button.props.accessibilityState).toEqual({ selected: false });
      });
    },
  );
});
