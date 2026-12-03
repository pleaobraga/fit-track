import { Line, Path } from 'react-native-svg';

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

/**
 * The work of each workout as bars (mockup 32). A bar done outside the usual position is only an
 * outline; a zero is no bar at all. The selected one has its label above.
 */
export function BarChart({ marks, ticks, formatTick, months, selected, onSelect }: ChartProps) {
  const colors = useColors();
  const { width, onLayout } = useChartWidth();
  if (marks.length === 0) return null;
  const plot = plotPositions(width, marks.length);
  const active = activeIndex(selected, marks.length);
  const barWidth = Math.min(MAX_BAR_WIDTH, BAR_SHARE_OF_GAP * plot.gap);
  const activeX = active === null ? undefined : plot.xs[active];
  const activeMark = active === null ? undefined : marks[active];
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
        const d = barPath(x - barWidth / 2, barWidth, top, BAR_FRAME.bottom);
        return mark.hollow ? (
          <Path
            key={index}
            testID={`bar-shape-${index}`}
            d={d}
            fill="none"
            stroke={colors.accent}
            strokeWidth={OUTLINE_WIDTH}
          />
        ) : (
          <Path key={index} testID={`bar-shape-${index}`} d={d} fill={colors.accent} />
        );
      })}
      {activeMark !== undefined && activeX !== undefined && (
        <SelectionLabel prefix="bar" text={activeMark.label} centerX={activeX} width={width} />
      )}
      <ChartMonths prefix="bar" frame={BAR_FRAME} xs={plot.xs} months={months} />
    </ChartSurface>
  );
}
