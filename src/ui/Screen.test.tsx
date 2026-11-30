import { act, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet, Text } from 'react-native';

import { PlaceholderScreen } from './PlaceholderScreen';
import { Screen } from './Screen';

describe('Screen', () => {
  it('keeps the bottom safe area and the bottom padding by default', async () => {
    await render(
      <Screen>
        <Text>conteúdo</Text>
      </Screen>,
    );

    expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({
      top: 'additive',
      bottom: 'additive',
    });
    const content = screen.getByText('conteúdo').parent;
    expect(StyleSheet.flatten(content?.props.style).paddingBottom).toBe(20);
  });

  it('leaves the bottom to the tab bar for a tab screen', async () => {
    await render(
      <Screen inTab>
        <Text>conteúdo</Text>
      </Screen>,
    );

    expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({ bottom: 'off' });
    const content = screen.getByText('conteúdo').parent;
    expect(StyleSheet.flatten(content?.props.style).paddingBottom).toBe(0);
  });

  it('does the same when the tab screen scrolls', async () => {
    await render(
      <Screen inTab scroll>
        <Text>conteúdo</Text>
      </Screen>,
    );

    expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({ bottom: 'off' });
  });

  it('is what the placeholder tab screens use', async () => {
    await render(<PlaceholderScreen title="Hoje" />);
    expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({ bottom: 'off' });
  });

  describe('with the keyboard open', () => {
    // Jest's Keyboard has no `emit`: capture the listeners the screen registers and call them.
    const handlers: Record<string, (event: unknown) => void> = {};
    beforeEach(() => {
      jest.spyOn(Keyboard, 'addListener').mockImplementation((name, handler) => {
        handlers[name] = handler as (event: unknown) => void;
        return { remove: jest.fn() };
      });
    });
    afterEach(() => jest.restoreAllMocks());

    const show = (height: number) =>
      act(() => handlers.keyboardDidShow?.({ endCoordinates: { height } }));
    const hide = () => act(() => handlers.keyboardDidHide?.({}));

    it('adds the keyboard height to the padding and keeps the navigation bar inset', async () => {
      await render(
        <Screen>
          <Text>conteúdo</Text>
        </Screen>,
      );

      await show(300);

      // The keyboard height excludes the navigation bar: its inset stays on, on top of the padding.
      expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({
        top: 'additive',
        bottom: 'additive',
      });
      const content = screen.getByText('conteúdo').parent;
      expect(StyleSheet.flatten(content?.props.style).paddingBottom).toBe(300 + 8);
    });

    it('goes back to the usual bottom space when the keyboard closes', async () => {
      await render(
        <Screen>
          <Text>conteúdo</Text>
        </Screen>,
      );

      await show(300);
      await hide();

      expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({
        bottom: 'additive',
      });
      const content = screen.getByText('conteúdo').parent;
      expect(StyleSheet.flatten(content?.props.style).paddingBottom).toBe(20);
    });

    it('does the same for a scrolling stack screen', async () => {
      await render(
        <Screen scroll>
          <Text>conteúdo</Text>
        </Screen>,
      );

      await show(300);

      expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({
        bottom: 'additive',
      });
      // The scroll view's content container style, as the last bottom padding in the list.
      const scroll = screen.getByText('conteúdo').parent?.parent;
      const styles = StyleSheet.flatten(scroll?.props.contentContainerStyle);
      expect(styles.paddingBottom).toBe(308);
    });

    it('leaves a tab screen alone', async () => {
      await render(
        <Screen inTab>
          <Text>conteúdo</Text>
        </Screen>,
      );

      await show(300);

      expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({ bottom: 'off' });
      const content = screen.getByText('conteúdo').parent;
      expect(StyleSheet.flatten(content?.props.style).paddingBottom).toBe(0);
    });
  });
});
