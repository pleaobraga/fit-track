import type { Meta, StoryObj } from '@storybook/react-vite';
import { Ellipsis, Pencil, Plus, Smartphone, Trash2 } from 'lucide-react';
import { expect, userEvent, within } from 'storybook/test';

import { Menu, MenuItem, MenuSeparator } from './Menu';

const trigger = (
  <button
    type="button"
    aria-label="Mais opções"
    className="inline-flex size-11 items-center justify-center rounded-[12px] border border-line-2"
  >
    <Ellipsis size={20} />
  </button>
);

const meta = {
  component: Menu,
  args: { trigger, align: 'start', children: null },
  // While the menu is open, Radix hides the rest of the page from screen readers and keeps the
  // focus inside the menu; axe still counts the hidden page's buttons as focusable. (These rules
  // replace the preview's, so its colour-contrast exception is repeated.)
  parameters: {
    a11y: {
      config: {
        rules: [
          { id: 'aria-hidden-focus', enabled: false },
          { id: 'color-contrast', enabled: false },
        ],
      },
    },
  },
} satisfies Meta<typeof Menu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Users: Story = {
  args: {
    width: 300,
    children: (
      <>
        <MenuItem
          icon={<Smartphone size={18} />}
          label="Galaxy S23"
          sub="dados de 12/12, 14:53"
          checked
          onSelect={() => {}}
        />
        <MenuItem
          icon={<Smartphone size={18} />}
          label="Redmi Note 15 Pro"
          sub="dados de 12/12, 15:10"
          onSelect={() => {}}
        />
        <MenuSeparator />
        <MenuItem
          icon={<Plus size={18} />}
          label="Ligar outro celular"
          accent
          onSelect={() => {}}
        />
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Mais opções' }));
    await expect(await within(document.body).findByText('Ligar outro celular')).toBeVisible();
  },
};

export const MoreOptions: Story = {
  args: {
    width: 330,
    children: (
      <>
        <MenuItem
          icon={<Pencil size={17} />}
          label="Renomear"
          sub="só neste computador"
          onSelect={() => {}}
        />
        <MenuSeparator />
        <MenuItem
          icon={<Trash2 size={17} />}
          label="Apagar os dados do Galaxy S23"
          sub="só deste computador"
          danger
          onSelect={() => {}}
        />
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Mais opções' }));
    await expect(await within(document.body).findByText('Renomear')).toBeVisible();
  },
};
