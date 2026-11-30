import { fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import { Text } from 'react-native';

import TabsLayout from './TabsLayout';

function page(name: string) {
  function Page() {
    return <Text>{`conteúdo ${name}`}</Text>;
  }
  return Page;
}

const renderTabs = () =>
  renderRouter({
    '(tabs)/_layout': TabsLayout,
    '(tabs)/index': page('hoje'),
    '(tabs)/calendar': page('calendario'),
    '(tabs)/routines': page('fichas'),
    '(tabs)/exercises': page('exercicios'),
    '(tabs)/analysis': page('analises'),
  });

// Jest runs as iOS, where the navigator gives the tabs the "button" role (Android: "tab").
const getTabs = () => screen.getAllByRole('button');

describe('TabsLayout', () => {
  it('shows the five tabs in order, with Hoje first', async () => {
    await renderTabs();

    const tabs = getTabs();
    expect(tabs.map((tab) => within(tab).getByText(/.+/).props.children)).toEqual([
      'Hoje',
      'Calendário',
      'Fichas',
      'Exercícios',
      'Análises',
    ]);
    expect(screen.getByText('conteúdo hoje')).toBeOnTheScreen();
    // Only the tab in use carries the accent bar.
    expect(within(tabs[0]!).getByTestId('tab-indicator')).toBeOnTheScreen();
    expect(screen.getAllByTestId('tab-indicator')).toHaveLength(1);
  });

  it('moves to another tab when it is pressed', async () => {
    await renderTabs();

    await fireEvent.press(screen.getByText('Análises'));

    expect(screen.getByText('conteúdo analises')).toBeOnTheScreen();
    expect(within(getTabs()[4]!).getByTestId('tab-indicator')).toBeOnTheScreen();
    expect(screen.getAllByTestId('tab-indicator')).toHaveLength(1);
  });
});
