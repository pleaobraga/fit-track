import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from './Button';
import { Dialog } from './Dialog';

const meta = {
  component: Dialog,
  args: {
    open: true,
    onOpenChange: () => {},
    title: 'Apagar os dados do Galaxy S23?',
    description: 'Os treinos dele saem deste navegador. No celular nada muda.',
    width: 520,
    children: (
      <div className="mt-6 flex justify-end gap-3">
        <Button kind="line">Cancelar</Button>
        <Button kind="danger">Apagar</Button>
      </div>
    ),
  },
} satisfies Meta<typeof Dialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Closable: Story = {};
export const NotClosable: Story = { args: { closable: false } };
