import Svg, { Rect } from 'react-native-svg';

/** The drawing is 16 x 18 units: two bars of 6 with 4 between them, the full height (telas/66, frame 2). */
const WIDTH = 16;
const HEIGHT = 18;
const BAR = 6;
const GAP = 4;
const RADIUS = 1.5;

type Props = {
  /** The height of the icon; the bars scale with it (18 draws them 6 wide, the notice's 16 a bit thinner). */
  size: number;
  color: string;
  /** Defaults to "pause-icon". */
  testID?: string;
};

/**
 * The pause icon, filled. lucide's `Pause` is two outlined rectangles; the mockups ask for two solid
 * bars, thinner than that outline, so this one is drawn here instead.
 */
export function PauseIcon({ size, color, testID = 'pause-icon' }: Props) {
  const scale = size / HEIGHT;
  return (
    <Svg testID={testID} width={WIDTH * scale} height={size} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      <Rect
        testID="pause-bar-left"
        x={0}
        y={0}
        width={BAR}
        height={HEIGHT}
        rx={RADIUS}
        fill={color}
      />
      <Rect
        testID="pause-bar-right"
        x={BAR + GAP}
        y={0}
        width={BAR}
        height={HEIGHT}
        rx={RADIUS}
        fill={color}
      />
    </Svg>
  );
}
