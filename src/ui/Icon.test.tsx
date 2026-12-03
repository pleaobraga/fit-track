import { render } from '@testing-library/react-native';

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
