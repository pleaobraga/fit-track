import Svg, { Circle, Path, Rect } from 'react-native-svg';

type Props = {
  size: number;
  color: string;
  /** Defaults to "weightlifter-icon". */
  testID?: string;
};

/**
 * Custom barbell weightlifter bust icon for the Treinos tab (mockup 116 · Option 2),
 * drawn in Lucide's 24x24 / 1.8 stroke style.
 */
export function WeightlifterIcon({ size, color, testID = 'weightlifter-icon' }: Props) {
  return (
    <Svg
      testID={testID}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M2 7h20" />
      <Rect x={4} y={4} width={2.4} height={6} rx={1} />
      <Rect x={17.6} y={4} width={2.4} height={6} rx={1} />
      <Circle cx={12} cy={11.5} r={2.2} />
      <Path d="M8.5 7v4.5a3.5 3.5 0 0 0 7 0V7" />
      <Path d="M7.5 20a4.5 4.5 0 0 1 9 0" />
    </Svg>
  );
}
