import type { Meta, StoryObj } from '@storybook/react-vite';
import { RefreshCw } from 'lucide-react';

import { Button } from './Button';

const meta = { component: Button, args: { children: 'Tentar de novo' } } satisfies Meta<
  typeof Button
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Fill: Story = {};
export const Line: Story = { args: { kind: 'line', children: 'Copiar log' } };
export const Danger: Story = { args: { kind: 'danger', children: 'Apagar' } };
export const Quiet: Story = {
  args: {
    kind: 'quiet',
    children: (
      <>
        <RefreshCw size={17} /> Atualizar
      </>
    ),
  },
};
export const Disabled: Story = { args: { children: 'Salvar', disabled: true } };
