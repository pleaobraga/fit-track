import { Circle, Line, Polyline } from 'react-native-svg';

import { useColors } from '@/theme/ThemeProvider';

import { LINE_FRAME, activeIndex, plotPositions, plotY, type ChartProps } from './chartFrame';
import { ChartGrid, ChartMonths, ChartSurface, SelectionLabel, useChartWidth } from './chartParts';

const POINT_RADIUS = 4;
const SELECTED_POINT_RADIUS = 5.5;
const POINT_OUTLINE = 2;
const LINE_WIDTH = 2;

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * The highest load of each workout as a line (mockup 32). A point done outside the usual position
 * is hollow; the selected one is larger, with a dashed guide and its label above.
 */
export function LineChart({ marks, ticks, formatTick, months, selected, onSelect }: ChartProps) {
  const colors = useColors();
  const { width, onLayout } = useChartWidth();
  if (marks.length === 0) return null;
  const plot = plotPositions(width, marks.length);
  const active = activeIndex(selected, marks.length);
  const ys = marks.map((mark) => plotY(mark.value, ticks, LINE_FRAME));
  const activeX = active === null ? undefined : plot.xs[active];
  const activeMark = active === null ? undefined : marks[active];
  return (
    <ChartSurface
      prefix="line"
      frame={LINE_FRAME}
      width={width}
      onLayout={onLayout}
      plot={plot}
      marks={marks}
      active={active}
      onSelect={onSelect}
    >
      <ChartGrid
        prefix="line"
        frame={LINE_FRAME}
        width={width}
        ticks={ticks}
        formatTick={formatTick}
      />
      {activeX !== undefined && (
        <Line
          testID="line-guide"
          x1={activeX}
          y1={LINE_FRAME.top}
          x2={activeX}
          y2={LINE_FRAME.bottom}
          stroke={colors.line3}
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      )}
      {marks.length > 1 && (
        <Polyline
          testID="line-polyline"
          points={plot.xs.map((x, index) => `${round(x)},${round(ys[index] ?? 0)}`).join(' ')}
          fill="none"
          stroke={colors.text}
          strokeWidth={LINE_WIDTH}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {marks.map((mark, index) => (
        <Circle
          key={index}
          testID={`line-point-${index}`}
          cx={plot.xs[index]}
          cy={ys[index]}
          r={index === active ? SELECTED_POINT_RADIUS : POINT_RADIUS}
          fill={mark.hollow ? colors.background : colors.text}
          stroke={mark.hollow ? colors.text : colors.background}
          strokeWidth={POINT_OUTLINE}
        />
      ))}
      {activeMark !== undefined && activeX !== undefined && (
        <SelectionLabel prefix="line" text={activeMark.label} centerX={activeX} width={width} />
      )}
      <ChartMonths prefix="line" frame={LINE_FRAME} xs={plot.xs} months={months} />
    </ChartSurface>
  );
}
