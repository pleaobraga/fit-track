import { G, Line, Path } from 'react-native-svg';

import type { ChartMark } from '@/domain/analysis/evolution';

import { useColors } from '@/theme/ThemeProvider';

import {
  AXIS_WIDTH,
  BAR_FRAME,
  activeIndex,
  plotPositions,
  plotY,
  type ChartProps,
} from './chartFrame';
import { ChartGrid, ChartMonths, ChartSurface, SelectionLabel, useChartWidth } from './chartParts';

const MAX_BAR_WIDTH = 18;
const BAR_SHARE_OF_GAP = 0.6;
const CORNER_RADIUS = 4;
const OUTLINE_WIDTH = 1.8;
/** The dark line between two parts of a stacked bar (mockup 200). */
const SLICE_GAP = 1.5;
const DIMMED = 0.55;

const round = (value: number) => Math.round(value * 100) / 100;

/** A bar from `bottom` up to `top`, its two top corners rounded as in the drawing. */
function barPath(left: number, width: number, top: number, bottom: number): string {
  const radius = Math.min(CORNER_RADIUS, bottom - top, width / 2);
  const straight = width - 2 * radius;
  return (
    `M${round(left)} ${bottom}V${round(top + radius)}` +
    `a${round(radius)} ${round(radius)} 0 0 1 ${round(radius)}-${round(radius)}` +
    `h${round(straight)}` +
    `a${round(radius)} ${round(radius)} 0 0 1 ${round(radius)} ${round(radius)}V${bottom}z`
  );
}

/** A part of a stacked bar below the top one: square, from `bottom` up to `top`. */
function slicePath(left: number, width: number, top: number, bottom: number): string {
  return `M${round(left)} ${round(bottom)}V${round(top)}H${round(left + width)}V${round(bottom)}z`;
}

type Props = ChartProps & {
  /** With a selection, the other bars fade (mockup 200). */
  dimOthers?: boolean;
};

/**
 * The work of each workout as bars (mockup 32). A bar done outside the usual position is only an
 * outline; a zero is no bar at all. The selected one has its label above. A mark with slices is a
 * stacked bar, its parts from the base up, a thin gap between them and only the top one rounded.
 */
export function BarChart({
  marks,
  ticks,
  formatTick,
  months,
  selected,
  onSelect,
  dimOthers = false,
}: Props) {
  const colors = useColors();
  const { width, onLayout } = useChartWidth();
  if (marks.length === 0) return null;
  const plot = plotPositions(width, marks.length);
  const active = activeIndex(selected, marks.length);
  const barWidth = Math.min(MAX_BAR_WIDTH, BAR_SHARE_OF_GAP * plot.gap);
  const activeX = active === null ? undefined : plot.xs[active];
  const activeMark = active === null ? undefined : marks[active];
  const stackedBar = (
    index: number,
    slices: NonNullable<ChartMark['slices']>,
    left: number,
    opacity: number,
  ) => {
    const drawn = slices.filter((slice) => slice.value > 0);
    let sum = 0;
    let below = BAR_FRAME.bottom;
    return (
      <G key={index}>
        {drawn.map((slice, part) => {
          sum += slice.value;
          const top = plotY(sum, ticks, BAR_FRAME);
          const bottom = part === 0 ? BAR_FRAME.bottom : below - SLICE_GAP;
          below = top;
          if (bottom - top <= 0) return null;
          const d =
            part === drawn.length - 1
              ? barPath(left, barWidth, top, bottom)
              : slicePath(left, barWidth, top, bottom);
          return (
            <Path
              key={part}
              testID={`bar-slice-${index}-${part}`}
              d={d}
              fill={slice.color}
              opacity={opacity}
            />
          );
        })}
      </G>
    );
  };
  return (
    <ChartSurface
      prefix="bar"
      frame={BAR_FRAME}
      width={width}
      onLayout={onLayout}
      plot={plot}
      marks={marks}
      active={active}
      onSelect={onSelect}
    >
      <ChartGrid
        prefix="bar"
        frame={BAR_FRAME}
        width={width}
        ticks={ticks}
        formatTick={formatTick}
      />
      <Line
        testID="bar-baseline"
        x1={AXIS_WIDTH}
        y1={BAR_FRAME.bottom}
        x2={width}
        y2={BAR_FRAME.bottom}
        stroke={colors.line2}
        strokeWidth={1}
      />
      {marks.map((mark, index) => {
        const x = plot.xs[index];
        const top = plotY(mark.value, ticks, BAR_FRAME);
        if (x === undefined || mark.value <= 0 || top >= BAR_FRAME.bottom || barWidth <= 0) {
          return null;
        }
        const left = x - barWidth / 2;
        const opacity = dimOthers && active !== null && active !== index ? DIMMED : 1;
        if (mark.slices !== undefined) {
          return stackedBar(index, mark.slices, left, opacity);
        }
        const d = barPath(left, barWidth, top, BAR_FRAME.bottom);
        return mark.hollow ? (
          <Path
            key={index}
            testID={`bar-shape-${index}`}
            d={d}
            fill="none"
            stroke={colors.accent}
            strokeWidth={OUTLINE_WIDTH}
            opacity={opacity}
          />
        ) : (
          <Path
            key={index}
            testID={`bar-shape-${index}`}
            d={d}
            fill={colors.accent}
            opacity={opacity}
          />
        );
      })}
      {activeMark !== undefined && activeX !== undefined && (
        <SelectionLabel prefix="bar" text={activeMark.label} centerX={activeX} width={width} />
      )}
      <ChartMonths prefix="bar" frame={BAR_FRAME} xs={plot.xs} months={months} />
    </ChartSurface>
  );
}
