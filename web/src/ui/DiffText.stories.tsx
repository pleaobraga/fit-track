import type { Meta, StoryObj } from '@storybook/react-vite';

import { DiffText } from './DiffText';

const meta = { component: DiffText } satisfies Meta<typeof DiffText>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Up: Story = {
  args: { diff: { direction: 'up', text: '2.769 kg', spoken: '2.769 quilos a mais' } },
};
export const Down: Story = {
  args: { diff: { direction: 'down', text: '1.440 kg', spoken: '1.440 quilos a menos' } },
};
export const WithoutUnit: Story = {
  args: { diff: { direction: 'up', text: '420 kg', spoken: '420 quilos a mais' }, unit: false },
};
export const Same: Story = { args: { diff: { direction: 'same', text: '0 kg', spoken: 'igual' } } };
