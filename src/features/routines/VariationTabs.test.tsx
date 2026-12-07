import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentType } from 'react';
import {
  GestureHandlerRootView,
  ScrollView as GestureScrollView,
} from 'react-native-gesture-handler';

import { ancestorTypes, layoutEvent, scrollToOf } from '@/testing/scrollViewProbe';

import { VariationTabs } from './VariationTabs';

const LABELS = ['Foco peito e Costas!', 'Pernas e gluteos 123', 'Foco peito e Costas! 2'];

async function renderTabs(selected: number, labels = LABELS) {
  const ui = (value: number) => (
    <GestureHandlerRootView>
      <VariationTabs
        labels={labels}
        selected={value}
        onSelect={jest.fn()}
        onDuplicate={jest.fn()}
        onRemove={jest.fn()}
      />
    </GestureHandlerRootView>
  );
  const result = await render(ui(selected));
  // Gesture handler hands the scroll gesture up in a microtask: let it settle inside act.
  await act(async () => {});
  return { ...result, ui };
}

describe('VariationTabs', () => {
  it('is the scroll view of gesture handler, which cooperates with the gesture list around it', async () => {
    await renderTabs(0);
    expect(ancestorTypes('variation-tabs')).toContain(GestureScrollView as ComponentType);
  });

  it('draws the tabs and the + 48 dp high (validation point F)', async () => {
    await renderTabs(0);
    const buttons = screen.getAllByRole('button');
    expect(buttons[0]).toHaveStyle({ minHeight: 48 });
    expect(buttons[buttons.length - 1]).toHaveStyle({ width: 48, height: 48 });
  });

  it('scrolls the selected tab into view when the selection changes', async () => {
    const { ui, rerender } = await renderTabs(0);
    await fireEvent(screen.getByTestId('variation-tabs'), 'layout', layoutEvent(0, 300));
    const tabs = screen.getAllByRole('button').slice(0, 3);
    await fireEvent(tabs[0] as never, 'layout', layoutEvent(0, 150));
    await fireEvent(tabs[1] as never, 'layout', layoutEvent(156, 150));
    await fireEvent(tabs[2] as never, 'layout', layoutEvent(312, 170));
    const scrollTo = scrollToOf('variation-tabs');
    scrollTo.mockClear();

    await rerender(ui(2));

    // Centred on the tab: 312 + 170 / 2 - 300 / 2 = 247.
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 247, animated: true });
  });

  it('scrolls to a selected tab that is laid out after the selection, as a duplicated one is', async () => {
    const { ui, rerender } = await renderTabs(0, LABELS.slice(0, 2));
    await fireEvent(screen.getByTestId('variation-tabs'), 'layout', layoutEvent(0, 300));
    const scrollTo = scrollToOf('variation-tabs');
    scrollTo.mockClear();

    await rerender(
      <GestureHandlerRootView>
        <VariationTabs
          labels={LABELS}
          selected={2}
          onSelect={jest.fn()}
          onDuplicate={jest.fn()}
          onRemove={jest.fn()}
        />
      </GestureHandlerRootView>,
    );
    await act(async () => {});
    const tabs = screen.getAllByRole('button').slice(0, 3);
    await fireEvent(tabs[2] as never, 'layout', layoutEvent(312, 170));

    expect(scrollTo).toHaveBeenLastCalledWith({ x: 247, animated: true });
    expect(ui).toBeDefined();
  });

  it('never scrolls to a negative offset', async () => {
    await renderTabs(0);
    await fireEvent(screen.getByTestId('variation-tabs'), 'layout', layoutEvent(0, 400));
    const scrollTo = scrollToOf('variation-tabs');
    scrollTo.mockClear();

    const tabs = screen.getAllByRole('button').slice(0, 3);
    await fireEvent(tabs[0] as never, 'layout', layoutEvent(0, 150));

    expect(scrollTo).toHaveBeenLastCalledWith({ x: 0, animated: true });
  });
});
