import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

/**
 * Keeps the selected tab of a horizontal row in view: when the selection changes, and when the
 * selected tab or the row is laid out (a tab added by "Duplicar variação" is laid out after the
 * selection that points at it). The tab is centred, which the scroll view clamps at both ends.
 * Put `scrollRef` as the `ref` and `onLayout` on the scroll view and `tabOnLayout(index)` on each tab.
 */
export function useRevealSelectedTab(selected: number) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabs = useRef<{ x: number; width: number }[]>([]);
  const viewport = useRef(0);

  const reveal = useCallback(() => {
    const tab = tabs.current[selected];
    if (!tab || viewport.current === 0) return;
    ref.current?.scrollTo({
      x: Math.max(0, tab.x + tab.width / 2 - viewport.current / 2),
      animated: true,
    });
  }, [selected]);

  useEffect(reveal, [selected, reveal]);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewport.current = event.nativeEvent.layout.width;
      reveal();
    },
    [reveal],
  );

  const tabOnLayout = useCallback(
    (index: number) => (event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      tabs.current[index] = { x, width };
      if (index === selected) reveal();
    },
    [reveal, selected],
  );

  return { scrollRef: ref, onLayout, tabOnLayout };
}
