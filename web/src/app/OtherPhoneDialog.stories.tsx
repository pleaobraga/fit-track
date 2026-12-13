import type { Meta, StoryObj } from '@storybook/react-vite';

import { OtherPhoneDialog } from './OtherPhoneDialog';

const hello = (name: string) => ({
  t: 'hello' as const,
  v: 1,
  identity: 'other',
  name,
  size: 1000,
});

const meta = {
  component: OtherPhoneDialog,
  args: {
    pending: {
      phone: hello('Redmi Note 15 Pro'),
      currentName: 'Galaxy S23',
      sameName: false,
      suggested: 'Redmi Note 15 Pro',
      answer: () => {},
    },
  },
} satisfies Meta<typeof OtherPhoneDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 286, Tela 1. */
export const AnotherPhone: Story = {};
/** 287, Tela 1. */
export const SameName: Story = {
  args: {
    pending: {
      phone: hello('Galaxy S23'),
      currentName: 'Galaxy S23',
      sameName: true,
      suggested: 'Galaxy S23 (2)',
      answer: () => {},
    },
  },
};
