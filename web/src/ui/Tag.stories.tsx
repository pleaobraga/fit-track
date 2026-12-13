import type { Meta, StoryObj } from '@storybook/react-vite';

import { Tag } from './Tag';

const meta = { component: Tag, args: { children: 'Inferiores' } } satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Variation: Story = {};
export const Short: Story = { args: { children: 'A1' } };
