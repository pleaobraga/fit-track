import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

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
});
