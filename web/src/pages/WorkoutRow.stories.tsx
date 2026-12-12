import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';

import type { HistoryItem } from '@/db/repositories/workoutQueries';

import { Card } from '../ui/Card';
import { DayBox, WorkoutRow } from './WorkoutRow';

const item: HistoryItem = {
  id: 'w1',
  title: 'Ficha A · Inferiores',
  titleParts: { name: 'Ficha A', variation: 'Inferiores' },
  shortTitle: 'A',
  status: 'completed',
  date: '2026-12-09',
  startedAt: new Date(2026, 11, 9, 18, 24).getTime(),
  endedAt: new Date(2026, 11, 9, 19, 18).getTime(),
  durationMs: 54 * 60_000,
  estimatedSeconds: 49 * 60,
  timesKnown: true,
  groups: ['Quadríceps'],
  placeName: null,
  work: 15_698_000,
};

const meta = {
  component: WorkoutRow,
  args: { item },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Card className="w-[900px] overflow-hidden">
          <Story />
        </Card>
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof WorkoutRow>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A row of Últimos treinos (281). */
export const Wide: Story = {};
/** A row of the Treinos list (282), the open one. */
export const CompactSelected: Story = { args: { compact: true, selected: true } };
export const NotDone: Story = { args: { item: { ...item, status: 'incomplete' } } };
export const NoTimes: Story = {
  args: { item: { ...item, timesKnown: false, titleParts: { name: 'Ficha B', variation: null } } },
};
export const Day: StoryObj<typeof DayBox> = { render: () => <DayBox date="2026-12-09" /> };
