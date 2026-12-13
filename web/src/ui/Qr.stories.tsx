import type { Meta, StoryObj } from '@storybook/react-vite';
import { Smartphone } from 'lucide-react';

import { Qr } from './Qr';

const LINK = 'fittrack://ligar?s=0123456789abcdef0123456789abcdef';

const meta = { component: Qr, args: { text: LINK, size: 300 } } satisfies Meta<typeof Qr>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithIcon: Story = {};
export const Faded: Story = {
  args: {
    faded: true,
    center: (
      <div className="flex size-12 items-center justify-center rounded-full bg-accent-tile text-accent">
        <Smartphone size={22} />
      </div>
    ),
  },
};
