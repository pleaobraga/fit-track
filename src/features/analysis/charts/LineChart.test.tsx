import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { DEFAULT_CHART_WIDTH, LINE_FRAME } from './chartFrame';
import { flatStyle, layOut, marksOf, numberProp, paint, propOf, svgText } from './chartTestHelpers';
import { LineChart } from './LineChart';

// The eight workouts of the drawing: 70, 70, 72.5, 67.5, 72.5, 75, 70, 75 kg; the 4th and 7th hollow.
const VALUES = [70, 70, 72.5, 67.5, 72.5, 75, 70, 75];
const MONTHS = ['set', null, null, 'out', null, null, 'nov', null];

function setup(overrides: Partial<React.ComponentProps<typeof LineChart>> = {}) {
  const onSelect = jest.fn();
  const props = {
    marks: marksOf(VALUES, [3, 6]),
    ticks: [60, 70, 80],
    formatTick: (value: number) => String(value),
    months: MONTHS,
    selected: null,
    onSelect,
    ...overrides,
  };
  return { onSelect, props, ui: <LineChart {...props} /> };
}

function everyDrawnNumber(ids: string[], names: string[]): number[] {
  return ids.flatMap((id) => names.map((name) => numberProp(id, name)));
}

describe('LineChart', () => {
  it('gives every mark a touch target labelled with its value, and reports the press', async () => {
    const { ui, onSelect } = setup();
    await render(ui);
    expect(screen.getAllByRole('button')).toHaveLength(8);
    const button = screen.getByRole('button', { name: '26/11: 75 kg' });
    expect(button).toBe(screen.getByTestId('line-mark-7'));
    await fireEvent.press(button);
    expect(onSelect).toHaveBeenCalledWith(7);
  });

  it('clears the selection on a second press', async () => {
    const { ui, onSelect } = setup({ selected: 7 });
    await render(ui);
    expect(screen.getByTestId('line-mark-7').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('line-mark-6').props.accessibilityState).toEqual({ selected: false });
    await fireEvent.press(screen.getByTestId('line-mark-7'));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('shows the label of the selected mark only', async () => {
    const { props } = setup();
    const { rerender } = await render(<LineChart {...props} />);
    expect(screen.queryByTestId('line-label')).toBeNull();
    await rerender(<LineChart {...props} selected={7} />);
    expect(screen.getAllByTestId('line-label')).toHaveLength(1);
    expect(svgText('line-label')).toBe('26/11: 75 kg');
    expect(propOf('line-label-box', 'fill')).toEqual(paint(colors.surface2));
    expect(propOf('line-label-box', 'rx')).toBe(6);
    expect(propOf('line-label-box', 'height')).toBe(21);
    expect(propOf('line-label', 'fill')).toEqual(paint(colors.text));
    // The selected point is larger and has the dashed guide under the label.
    expect(propOf('line-point-7', 'r')).toBe(5.5);
    expect(propOf('line-point-6', 'r')).toBe(4);
    expect(propOf('line-guide', 'stroke')).toEqual(paint(colors.line3));
    expect(propOf('line-guide', 'strokeDasharray')).toEqual(['3', '3']);
  });

  it('reads a hollow mark as done outside the usual position', async () => {
    const { ui } = setup();
    await render(ui);
    expect(screen.getByTestId('line-mark-3').props.accessibilityLabel).toBe(
      '22/11: 67.5 kg, feito em 3º, fora da posição de sempre',
    );
    expect(screen.getByTestId('line-mark-2').props.accessibilityLabel).toBe('21/11: 72.5 kg');
    // Hollow: the colour of the card inside (D28), the text colour on the outline; the full one is the reverse.
    expect(propOf('line-point-3', 'fill')).toEqual(paint(colors.surface1));
    expect(propOf('line-point-3', 'stroke')).toEqual(paint(colors.text));
    expect(propOf('line-point-2', 'fill')).toEqual(paint(colors.text));
    expect(propOf('line-point-2', 'stroke')).toEqual(paint(colors.surface1));
    expect(propOf('line-point-2', 'strokeWidth')).toBe(2);
    expect(propOf('line-point-2', 'r')).toBe(4);
  });

  it('draws the points where the drawing puts them', async () => {
    const { ui } = setup();
    await render(ui);
    await layOut('line-chart', 280);
    expect(propOf('line-point-0', 'cx')).toBe(40);
    expect(propOf('line-point-7', 'cx')).toBe(268);
    expect(propOf('line-point-0', 'cy')).toBe(49);
    expect(propOf('line-point-2', 'cy')).toBe(39.25);
    expect(propOf('line-point-3', 'cy')).toBe(58.75);
    expect(propOf('line-point-5', 'cy')).toBe(29.5);
    expect(propOf('line-polyline', 'stroke')).toEqual(paint(colors.text));
    expect(propOf('line-polyline', 'strokeWidth')).toBe(2);
    expect(String(propOf('line-polyline', 'd'))).toMatch(/^M40 49 72\.57 49 105\.14 39\.25 /);
  });

  it('draws the grid with the ticks written by the caller, and the months only where given', async () => {
    const { ui } = setup({ formatTick: (value) => `${value} kg` });
    await render(ui);
    ['line-grid-0', 'line-grid-1', 'line-grid-2'].forEach((id, index) => {
      expect(propOf(id, 'stroke')).toEqual(paint(colors.line1));
      expect(propOf(id, 'y1')).toBe(LINE_FRAME.bottom - index * 39);
      expect(propOf(id, 'x1')).toBe(28);
    });
    expect(svgText('line-tick-0')).toBe('60 kg');
    expect(svgText('line-tick-2')).toBe('80 kg');
    expect(propOf('line-tick-1', 'fill')).toEqual(paint(colors.textMuted));
    expect(propOf('line-tick-1', 'font')).toMatchObject({ fontSize: 10 });
    expect(svgText('line-month-0')).toBe('set');
    expect(svgText('line-month-3')).toBe('out');
    expect(svgText('line-month-6')).toBe('nov');
    expect(screen.queryByTestId('line-month-1')).toBeNull();
    expect(screen.queryByTestId('line-month-7')).toBeNull();
    expect(propOf('line-month-0', 'y')).toEqual([LINE_FRAME.monthsY]);
  });

  it('draws one point without a polyline, and nothing without marks', async () => {
    const { props } = setup();
    const { rerender } = await render(
      <LineChart {...props} marks={marksOf([70])} months={['set']} />,
    );
    await layOut('line-chart', 280);
    expect(propOf('line-point-0', 'cx')).toBe((28 + 12 + 280 - 12) / 2);
    expect(screen.queryByTestId('line-polyline')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await rerender(<LineChart {...props} marks={[]} months={[]} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('uses the width given by the layout', async () => {
    const { ui } = setup();
    await render(ui);
    expect(propOf('line-svg', 'width')).toBe(DEFAULT_CHART_WIDTH);
    expect(propOf('line-point-7', 'cx')).toBe(DEFAULT_CHART_WIDTH - 12);
    await layOut('line-chart', 200);
    expect(propOf('line-svg', 'width')).toBe(200);
    expect(propOf('line-svg', 'height')).toBe(LINE_FRAME.height);
    expect(propOf('line-point-7', 'cx')).toBe(188);
    expect(propOf('line-grid-0', 'x2')).toBe(200);
    // The touch targets follow it: the last one is centred on the last point and stays inside.
    const last = flatStyle('line-mark-7');
    expect(Number(last.left) + Number(last.width) / 2).toBeCloseTo(188, 9);
    expect(Number(last.left) + Number(last.width)).toBeLessThanOrEqual(200);
  });

  it('falls back to the default width when the layout says 0', async () => {
    const { ui } = setup();
    await render(ui);
    await layOut('line-chart', 0);
    expect(propOf('line-svg', 'width')).toBe(DEFAULT_CHART_WIDTH);
    expect(propOf('line-point-7', 'cx')).toBe(DEFAULT_CHART_WIDTH - 12);
  });

  it.each([
    ['one tick', [70]],
    ['equal ticks', [70, 70, 70]],
    ['no ticks', []],
  ])('draws every point at the bottom for %s, without NaN', async (_name, ticks) => {
    const { ui } = setup({ ticks });
    await render(ui);
    const ids = VALUES.map((_, index) => `line-point-${index}`);
    expect(everyDrawnNumber(ids, ['cx', 'cy']).every(Number.isFinite)).toBe(true);
    ids.forEach((id) => expect(propOf(id, 'cy')).toBe(LINE_FRAME.bottom));
    expect(String(propOf('line-polyline', 'd'))).not.toContain('NaN');
  });

  it('keeps a mark above the highest tick, below the lowest and at zero inside the plot', async () => {
    const { ui } = setup({ marks: marksOf([100, 5, 0, 70]), months: [null, null, null, null] });
    await render(ui);
    expect(propOf('line-point-0', 'cy')).toBe(LINE_FRAME.top);
    expect(propOf('line-point-1', 'cy')).toBe(LINE_FRAME.bottom);
    expect(propOf('line-point-2', 'cy')).toBe(LINE_FRAME.bottom);
    expect(propOf('line-point-3', 'cy')).toBe(49);
  });

  it('draws the zero line of a chart whose ticks start at 0 on the bottom', async () => {
    const { ui } = setup({
      marks: marksOf([0, 0, 0]),
      ticks: [0, 5, 10],
      months: [null, null, null],
    });
    await render(ui);
    expect(propOf('line-point-1', 'cy')).toBe(LINE_FRAME.bottom);
  });

  it('keeps the touch targets side by side, even with 50 marks', async () => {
    const values = Array.from({ length: 50 }, (_, index) => 60 + (index % 20));
    const months = values.map((_, index) => (index === 0 ? 'set' : index === 25 ? 'out' : null));
    const { ui } = setup({ marks: marksOf(values), months });
    await render(ui);
    await layOut('line-chart', 280);
    expect(screen.getAllByRole('button')).toHaveLength(50);
    for (let index = 0; index < 49; index += 1) {
      const current = flatStyle(`line-mark-${index}`);
      const next = flatStyle(`line-mark-${index + 1}`);
      expect(Number(current.left) + Number(current.width)).toBeCloseTo(Number(next.left), 9);
      expect(Number(current.width)).toBeGreaterThan(0);
    }
    expect(screen.getAllByTestId(/^line-month-/)).toHaveLength(2);
  });

  it.each([
    ['first', 0],
    ['last', 7],
  ])('keeps the label of the %s point inside the chart', async (_name, index) => {
    const { ui } = setup({ selected: index });
    await render(ui);
    await layOut('line-chart', 280);
    const x = numberProp('line-label-box', 'x');
    const width = numberProp('line-label-box', 'width');
    expect(x).toBeGreaterThanOrEqual(28);
    expect(x + width).toBeLessThanOrEqual(280);
  });

  it.each([[8], [99], [-1]])(
    'treats the selected index %s, outside the marks, as no selection',
    async (selected) => {
      const { ui, onSelect } = setup({ selected });
      await render(ui);
      expect(screen.queryByTestId('line-label')).toBeNull();
      expect(screen.queryByTestId('line-guide')).toBeNull();
      screen.getAllByRole('button').forEach((button) => {
        expect(button.props.accessibilityState).toEqual({ selected: false });
      });
      // A press on a mark selects it: the old index does not count as the selected one.
      await fireEvent.press(screen.getByTestId('line-mark-2'));
      expect(onSelect).toHaveBeenCalledWith(2);
    },
  );
});
