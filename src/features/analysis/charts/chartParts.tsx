import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import type { ChartMark } from '@/domain/analysis/evolution';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';

import {
  AXIS_WIDTH,
  LABEL_HEIGHT,
  LABEL_TEXT_BASELINE,
  LABEL_TOP,
  chartWidth,
  labelBox,
  plotY,
  touchTargets,
  type ChartFrame,
  type Plot,
} from './chartFrame';

const TICK_FONT_SIZE = 10;
const LABEL_FONT_SIZE = 11;
const LABEL_RADIUS = 6;
/** The drawing writes a tick label 3 points under its line, so the text sits centred on it. */
const TICK_TEXT_OFFSET = 3;

/** The width the container is laid out with (the default until it is), and what to give `onLayout`. */
export function useChartWidth(): { width: number; onLayout: (event: LayoutChangeEvent) => void } {
  const [measured, setMeasured] = useState(0);
  return {
    width: chartWidth(measured),
    onLayout: (event) => setMeasured(event.nativeEvent.layout.width),
  };
}

type SurfaceProps = {
  /** Prefix of the test ids: "line" or "bar". */
  prefix: 'line' | 'bar';
  frame: ChartFrame;
  width: number;
  onLayout: (event: LayoutChangeEvent) => void;
  plot: Plot;
  marks: ChartMark[];
  /** The selected mark, already checked against the marks. */
  active: number | null;
  onSelect: (index: number | null) => void;
  /** The drawing, in the svg's coordinates. */
  children: ReactNode;
};

/** The svg and, over it, one invisible button per mark. */
export function ChartSurface({
  prefix,
  frame,
  width,
  onLayout,
  plot,
  marks,
  active,
  onSelect,
  children,
}: SurfaceProps) {
  const targets = touchTargets(plot, width);
  return (
    <View testID={`${prefix}-chart`} onLayout={onLayout} style={{ height: frame.height }}>
      <Svg testID={`${prefix}-svg`} width={width} height={frame.height}>
        {children}
      </Svg>
      {marks.map((mark, index) => {
        const target = targets[index];
        if (target === undefined) return null;
        const selected = index === active;
        return (
          <Pressable
            key={index}
            testID={`${prefix}-mark-${index}`}
            accessibilityRole="button"
            accessibilityLabel={mark.spoken}
            accessibilityState={{ selected }}
            onPress={() => onSelect(selected ? null : index)}
            style={[
              styles.target,
              { left: target.left, width: target.width, height: frame.height },
            ]}
          />
        );
      })}
    </View>
  );
}

type GridProps = {
  prefix: 'line' | 'bar';
  frame: ChartFrame;
  width: number;
  ticks: number[];
  formatTick: (value: number) => string;
};

/** One horizontal line per tick, with its value written at the left. */
export function ChartGrid({ prefix, frame, width, ticks, formatTick }: GridProps) {
  const colors = useColors();
  return (
    <>
      {ticks.map((tick, index) => {
        // Equal ticks (a chart with a single value) are drawn once.
        if (ticks.indexOf(tick) !== index) return null;
        const y = plotY(tick, ticks, frame);
        return (
          <Fragment key={index}>
            <Line
              testID={`${prefix}-grid-${index}`}
              x1={AXIS_WIDTH}
              y1={y}
              x2={width}
              y2={y}
              stroke={colors.line1}
              strokeWidth={1}
            />
            <SvgText
              testID={`${prefix}-tick-${index}`}
              x={0}
              y={y + TICK_TEXT_OFFSET}
              fontFamily={fontFamilies.regular}
              fontSize={TICK_FONT_SIZE}
              fill={colors.textMuted}
            >
              {formatTick(tick)}
            </SvgText>
          </Fragment>
        );
      })}
    </>
  );
}

type MonthsProps = {
  prefix: 'line' | 'bar';
  frame: ChartFrame;
  xs: number[];
  months: (string | null)[];
};

/** The months, centred under the point they start at; the caller leaves out the ones it does not want. */
export function ChartMonths({ prefix, frame, xs, months }: MonthsProps) {
  const colors = useColors();
  return (
    <>
      {xs.map((x, index) => {
        const month = months[index];
        if (month === null || month === undefined) return null;
        return (
          <SvgText
            key={index}
            testID={`${prefix}-month-${index}`}
            x={x}
            y={frame.monthsY}
            textAnchor="middle"
            fontFamily={fontFamilies.regular}
            fontSize={TICK_FONT_SIZE}
            fill={colors.textMuted}
          >
            {month}
          </SvgText>
        );
      })}
    </>
  );
}

type LabelProps = { prefix: 'line' | 'bar'; text: string; centerX: number; width: number };

/** The label of the selected mark, at the top of the chart and never outside its width. */
export function SelectionLabel({ prefix, text, centerX, width }: LabelProps) {
  const colors = useColors();
  const box = labelBox(text, centerX, width);
  return (
    <>
      <Rect
        testID={`${prefix}-label-box`}
        x={box.x}
        y={LABEL_TOP}
        width={box.width}
        height={LABEL_HEIGHT}
        rx={LABEL_RADIUS}
        fill={colors.surface2}
      />
      <SvgText
        testID={`${prefix}-label`}
        x={box.x + box.width / 2}
        y={LABEL_TEXT_BASELINE}
        textAnchor="middle"
        fontFamily={fontFamilies.regular}
        fontSize={LABEL_FONT_SIZE}
        fill={colors.text}
      >
        {text}
      </SvgText>
    </>
  );
}

const styles = StyleSheet.create({
  target: { position: 'absolute', top: 0 },
});
