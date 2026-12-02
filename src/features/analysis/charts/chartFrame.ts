import type { ChartMark } from '@/domain/analysis/evolution';
import { xPositions, yPosition } from '@/domain/analysis/chartScale';

// The geometry of the two charts, in points: the numbers of the drawing in mockup 32, third row.
export const AXIS_WIDTH = 28; // the tick labels
export const EDGE = 12; // first and last point from the plot edges
export const LINE_FRAME = { height: 112, top: 10, bottom: 88, monthsY: 106 };
export const DEFAULT_CHART_WIDTH = 320; // until onLayout gives the real one

/** The label above a selected mark: the drawing's 72 × 21 box holds 12 characters of 11 pt text. */
export const LABEL_HEIGHT = 21;
export const LABEL_TOP = 1;
export const LABEL_TEXT_BASELINE = 15;
const LABEL_CHAR_WIDTH = 5;
const LABEL_PADDING = 12;

/**
 * The bars reach the top of their plot, so the bar chart keeps a band of its own for the label:
 * the label box plus the room for half of a hollow bar's outline, and no bar is drawn under it.
 * The line chart keeps the drawing's frame: its points never reach the label.
 */
const BAR_LABEL_BAND = LABEL_TOP + LABEL_HEIGHT + 3 - LINE_FRAME.top;
export const BAR_FRAME = {
  height: 94 + BAR_LABEL_BAND,
  top: 10 + BAR_LABEL_BAND,
  bottom: 76 + BAR_LABEL_BAND,
  monthsY: 90 + BAR_LABEL_BAND,
};

export type ChartFrame = typeof LINE_FRAME;

export type ChartProps = {
  marks: ChartMark[];
  ticks: number[];
  formatTick: (value: number) => string;
  /** The month to write under each mark, `null` where nothing is written. */
  months: (string | null)[];
  selected: number | null;
  onSelect: (index: number | null) => void;
};

/** The measured width, or the default one before the layout (and for anything unusable). */
export function chartWidth(measured: number): number {
  return Number.isFinite(measured) && measured > 0 ? measured : DEFAULT_CHART_WIDTH;
}

export type Plot = {
  /** The x of each point: the same for both charts, so the points of one sit over the bars of the other. */
  xs: number[];
  /** The space between two points (the whole plot for a single one). */
  gap: number;
};

export function plotPositions(width: number, count: number): Plot {
  const left = AXIS_WIDTH + EDGE;
  const right = Math.max(left, width - EDGE);
  return {
    xs: xPositions(count, left, right),
    gap: count > 1 ? (right - left) / (count - 1) : right - left,
  };
}

/**
 * One column per point, as wide as the space between points and centred on the point: they tile
 * the chart, never overlapping, the first and the last cut at the chart's edges.
 */
export function touchTargets(plot: Plot, width: number): { left: number; width: number }[] {
  const { xs, gap } = plot;
  if (xs.length === 0) return [];
  const edges = xs.map((x, index) => {
    const previous = xs[index - 1];
    return previous === undefined ? x - gap / 2 : (previous + x) / 2;
  });
  const lastX = xs[xs.length - 1] ?? 0;
  edges.push(lastX + gap / 2);
  const first = edges[0] ?? 0;
  const last = edges[edges.length - 1] ?? 0;
  edges[0] = Math.max(0, first);
  edges[edges.length - 1] = Math.min(Math.max(width, edges[0]), last);
  return xs.map((_, index) => {
    const left = edges[index] ?? 0;
    return { left, width: Math.max(0, (edges[index + 1] ?? left) - left) };
  });
}

/** The y of a value, kept between the top and the bottom of the plot (never NaN). */
export function plotY(value: number, ticks: readonly number[], frame: ChartFrame): number {
  const y = yPosition(value, ticks, frame.top, frame.bottom);
  if (!Number.isFinite(y)) return frame.bottom;
  return Math.min(frame.bottom, Math.max(frame.top, y));
}

/** The selected index, or `null` when there is none or it no longer points at a mark. */
export function activeIndex(selected: number | null, count: number): number | null {
  if (selected === null || !Number.isInteger(selected) || selected < 0 || selected >= count) {
    return null;
  }
  return selected;
}

/** The box of the selected label: centred on its point, after the axis and inside the width. */
export function labelBox(
  label: string,
  centerX: number,
  width: number,
): { x: number; width: number } {
  const boxWidth = label.length * LABEL_CHAR_WIDTH + LABEL_PADDING;
  const x = Math.max(0, Math.min(width - boxWidth, Math.max(AXIS_WIDTH, centerX - boxWidth / 2)));
  return { x, width: boxWidth };
}
