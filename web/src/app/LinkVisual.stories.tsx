import type { Meta, StoryObj } from '@storybook/react-vite';

import { LinkVisual } from './LinkVisual';

const LINK = 'fittrack://ligar?s=0123456789abcdef0123456789abcdef';

const meta = {
  component: LinkVisual,
  args: { link: LINK, size: 300, state: { step: 'waiting', link: LINK } },
} satisfies Meta<typeof LinkVisual>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Starting: Story = { args: { state: { step: 'starting' }, link: null } };
export const Waiting: Story = {};
export const Linking: Story = { args: { state: { step: 'linking' } } };
export const Receiving: Story = {
  args: { state: { step: 'receiving', received: 640_000, size: 1_468_006 } },
};
export const Done: Story = {
  args: { state: { step: 'done', userId: 'a' }, receivedAt: 'hoje às 14:53' },
};
export const Failed: Story = { args: { state: { step: 'failed', reason: 'no-channel' } } };
