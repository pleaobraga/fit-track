import type { Meta, StoryObj } from '@storybook/react-vite';

import { AppIcon } from './AppIcon';

const meta = { component: AppIcon } satisfies Meta<typeof AppIcon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Small: Story = { args: { size: 28 } };
export const Large: Story = { args: { size: 64 } };
