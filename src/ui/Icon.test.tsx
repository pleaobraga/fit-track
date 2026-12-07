import { render, screen } from '@testing-library/react-native';

import { paint } from '@/features/analysis/charts/chartTestHelpers';

import { Icon, type IconName } from './Icon';

describe('Icon', () => {
  it('draws "back" as the chevron of the mockups, not an arrow', async () => {
    const { toJSON } = await render(<Icon name="back" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    // lucide names the glyph it drew in the class name of its svg.
    expect(svg.props.className).toBe('lucide lucide-chevron-left');
  });

  it('draws "rest" as the charging battery of the rest day', async () => {
    const { toJSON } = await render(<Icon name="rest" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-battery-charging');
  });

  it('has the "info" icon of the aviso toast', async () => {
    const { toJSON } = await render(<Icon name="info" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-info');
  });

  it('has the "chevron-down" of the unit selector', async () => {
    const { toJSON } = await render(<Icon name="chevron-down" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-chevron-down');
  });

  it('has the "chevron-up" that closes the card of the not-done exercises', async () => {
    const { toJSON } = await render(<Icon name="chevron-up" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-chevron-up');
  });

  it('draws "stop" as the circled stop, for the stopwatch and the paused bar', async () => {
    const { toJSON } = await render(<Icon name="stop" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-circle-stop lucide-stop-circle');
  });

  it('draws "finish" as the circled check of "Encerrar treino"', async () => {
    const { toJSON } = await render(<Icon name="finish" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-circle-check-big lucide-check-circle');
  });

  it('has the chart-line, list and download icons', async () => {
    const classes = {
      'chart-line': 'lucide-chart-line',
      list: 'lucide-list',
      download: 'lucide-download',
    };
    for (const [name, className] of Object.entries(classes)) {
      const { toJSON, unmount } = await render(<Icon name={name as IconName} />);
      const svg = toJSON();
      if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
      expect(svg.props.className).toContain(className);
      await unmount();
    }
  });

  it('has the "more-horizontal" icon of the exercise menu, lying down', async () => {
    const { toJSON } = await render(<Icon name="more-horizontal" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-ellipsis lucide-more-horizontal');
  });

  it('has the map-pin of the place and the sliders of the machine settings', async () => {
    const classes = {
      'map-pin': 'lucide lucide-map-pin',
      adjust: 'lucide lucide-sliders-horizontal',
    };
    for (const [name, className] of Object.entries(classes)) {
      const { toJSON, unmount } = await render(<Icon name={name as IconName} />);
      const svg = toJSON();
      if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
      expect(svg.props.className).toContain(className);
      await unmount();
    }
  });
});

describe('Icon: pause', () => {
  it('draws "pause" as two solid bars, each 6 wide with 4 between them, 18 high at size 18', async () => {
    await render(<Icon name="pause" size={18} color="#F2F0EA" />);
    const left = screen.getByTestId('pause-bar-left').props as Record<string, unknown>;
    const right = screen.getByTestId('pause-bar-right').props as Record<string, unknown>;
    // The drawing is 16 x 18 units at size 18: one unit is one dp.
    expect(screen.getByTestId('pause-icon').props.width).toBe(16);
    expect(screen.getByTestId('pause-icon').props.height).toBe(18);
    expect([left.x, left.width, left.height]).toEqual([0, 6, 18]);
    expect([right.x, right.width, right.height]).toEqual([10, 6, 18]);
    // Solid, in the colour given: filled and with no outline.
    expect(left.fill).toEqual(paint('#F2F0EA'));
    expect(right.fill).toEqual(paint('#F2F0EA'));
    expect(left.stroke).toBeUndefined();
  });

  it('scales with the size: the paused notice draws it at 16', async () => {
    await render(<Icon name="pause" size={16} />);
    const svg = screen.getByTestId('pause-icon').props;
    expect(svg.height).toBe(16);
    expect(svg.width).toBeCloseTo((16 * 16) / 18, 5);
  });

  it('keeps the testID it is given, like every other icon', async () => {
    await render(<Icon name="pause" testID="my-pause" />);
    expect(screen.getByTestId('my-pause')).toBeOnTheScreen();
    expect(screen.queryByTestId('pause-icon')).toBeNull();
  });

  it('is not the outlined lucide pause', async () => {
    const { toJSON } = await render(<Icon name="pause" />);
    expect(JSON.stringify(toJSON())).not.toContain('lucide-pause');
  });
});

describe('Icon: weightlifter & settings', () => {
  it('draws "weightlifter" as the custom barbell bust SVG (mockup 116 Option 2)', async () => {
    await render(<Icon name="weightlifter" size={20} color="#38BDF8" />);
    const svg = screen.getByTestId('weightlifter-icon');
    expect(svg.props.width).toBe(20);
    expect(svg.props.height).toBe(20);
  });

  it('draws "settings" as the classic lucide gear', async () => {
    const { toJSON } = await render(<Icon name="settings" />);
    const svg = toJSON();
    if (svg === null || Array.isArray(svg)) throw new Error('expected a single svg');
    expect(svg.props.className).toBe('lucide lucide-settings');
  });
});
