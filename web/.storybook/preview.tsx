import '../src/styles/app.css';

import type { Preview } from '@storybook/react-vite';

import { applyTheme } from '../src/theme';

applyTheme();

const preview: Preview = {
  decorators: [
    (Story) => (
      <div className="p-8">
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
    a11y: { test: 'error' },
  },
};

export default preview;
