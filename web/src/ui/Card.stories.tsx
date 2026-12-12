import type { Meta, StoryObj } from '@storybook/react-vite';

import { Card } from './Card';

const meta = { component: Card } satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithText: Story = {
  args: {
    className: 'w-72 px-5 py-4',
    children: (
      <>
        <div className="text-[14px] text-text-muted">Trabalho da semana</div>
        <div className="font-condensed text-[32px]">21.914 kg</div>
      </>
    ),
  },
};
