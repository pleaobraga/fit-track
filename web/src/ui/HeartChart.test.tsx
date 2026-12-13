import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HeartChart, type Band } from './HeartChart';

const MIN = 60_000;
const from = 10 * MIN;
const to = 40 * MIN;
const samples = { startedAt: from, stepSeconds: 60, values: Array.from({ length: 31 }, () => 100) };
const band = (key: string, start: number, end: number): Band => ({
  key,
  start,
  end,
  color: 'blue',
  opacity: 0.3,
  label: key,
});

describe('HeartChart', () => {
  it('draws only the part of a band inside the recording, and nothing outside the chart', () => {
    const { container } = render(
      <HeartChart
        samples={samples}
        from={from}
        to={to}
        label="Batimento no treino"
        onBand={() => {}}
        bands={[
          band('before', 0, 4 * MIN),
          band('across the start', 0, 16 * MIN),
          band('across the end', 34 * MIN, 50 * MIN),
        ]}
      />,
    );
    expect(screen.queryByRole('button', { name: 'before' })).toBeNull();
    const start = screen.getByRole('button', { name: 'across the start' });
    expect(start.style.left).toBe('0%');
    expect(parseFloat(start.style.width)).toBeCloseTo(20);
    const end = screen.getByRole('button', { name: 'across the end' });
    expect(parseFloat(end.style.left)).toBeCloseTo(80);
    expect(parseFloat(end.style.width)).toBeCloseTo(20);
    expect(start.parentElement?.classList).toContain('overflow-hidden');
    expect(container.querySelectorAll('[aria-label="before"]')).toHaveLength(0);
  });
});
