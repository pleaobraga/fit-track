import { fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { saveKey } from '@/garmin/keyStore';
import { resetGarminConnectedForTests } from '@/garmin/useGarminState';
import { clearSecureStore } from '@/testing/secureStore';

import TabsLayout from './TabsLayout';

beforeEach(() => {
  clearSecureStore();
  resetGarminConnectedForTests();
});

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
    '(tabs)/body': page('saude'),
    '(tabs)/settings': page('ajustes'),
  });

// Jest runs as iOS, where the navigator gives the tabs the "button" role (Android: "tab").
const getTabs = () => screen.getAllByRole('button');

describe('TabsLayout', () => {
  it('shows exactly the six tabs of before, in order, with no Garmin key', async () => {
    await renderTabs();
    await waitFor(() => expect(screen.getByText('conteúdo hoje')).toBeOnTheScreen());

    const tabs = getTabs();
    expect(tabs.map((tab) => within(tab).getByText(/.+/).props.children)).toEqual([
      'Treinos',
      'Calendário',
      'Fichas',
      'Exerc.',
      'Análises',
      'Config.',
    ]);
    expect(screen.getByText('conteúdo hoje')).toBeOnTheScreen();
    // Only the tab in use carries the accent bar.
    expect(within(tabs[0]!).getByTestId('tab-indicator')).toBeOnTheScreen();
    expect(screen.getAllByTestId('tab-indicator')).toHaveLength(1);
  });

  it('shows the Saúde tab, before Config., only while a Garmin key is stored', async () => {
    await saveKey('invented-key');
    await renderTabs();

    await waitFor(() => expect(getTabs()).toHaveLength(7));
    expect(getTabs().map((tab) => within(tab).getByText(/.+/).props.children)).toEqual([
      'Treinos',
      'Calendário',
      'Fichas',
      'Exerc.',
      'Análises',
      'Saúde',
      'Config.',
    ]);
    // Seven tabs of 51 dp: the label gets the whole width, with no side padding.
    for (const tab of getTabs()) expect(tab).toHaveStyle({ paddingHorizontal: 0 });
  });

  it('moves to another tab when it is pressed', async () => {
    await renderTabs();

    await fireEvent.press(screen.getByText('Config.'));

    expect(screen.getByText('conteúdo ajustes')).toBeOnTheScreen();
    expect(within(getTabs()[5]!).getByTestId('tab-indicator')).toBeOnTheScreen();
    expect(screen.getAllByTestId('tab-indicator')).toHaveLength(1);
  });
});
