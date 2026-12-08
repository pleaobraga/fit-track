import { fireEvent, render, screen } from '@testing-library/react-native';

import type { MachineSetting, ShownSettings } from '@/domain/machineSettings';

import { SettingsBox, SettingsValues } from './SettingsBox';

const seat: MachineSetting = { name: 'Altura do banco', value: '4' };
const back: MachineSetting = { name: 'Encosto', value: '2' };
const grip: MachineSetting = { name: 'Pegada', value: 'neutra' };

function shownOf(settings: MachineSetting[], flags: Partial<ShownSettings> = {}): ShownSettings {
  return { settings, fromDefault: false, leftEmpty: false, ...flags };
}

describe('SettingsValues', () => {
  it('writes each setting with its value, and "nenhum ajuste anotado" for none', async () => {
    const view = await render(<SettingsValues settings={[seat, back, grip]} />);
    expect(screen.getByText('Altura do banco 4 · Encosto 2 · Pegada neutra')).toBeOnTheScreen();
    await view.rerender(<SettingsValues settings={[]} />);
    expect(screen.getByText('nenhum ajuste anotado')).toBeOnTheScreen();
  });

  it('says "nenhum ajuste neste local" for a place left empty', async () => {
    const view = await render(<SettingsValues settings={[]} leftEmpty />);
    expect(screen.getByText('nenhum ajuste neste local')).toBeOnTheScreen();
    await view.rerender(
      <SettingsBox shown={shownOf([], { leftEmpty: true })} atPlace onPress={jest.fn()} />,
    );
    expect(
      screen.getByRole('button', { name: 'Ajustes do aparelho: nenhum ajuste neste local' }),
    ).toBeOnTheScreen();
  });
});

describe('SettingsBox', () => {
  it('opens on a press of the whole box, read with its values', async () => {
    const onPress = jest.fn();
    await render(<SettingsBox shown={shownOf([seat, back])} atPlace={false} onPress={onPress} />);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ajustes do aparelho: Altura do banco 4, Encosto 2' }),
    );
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('AJUSTES DO APARELHO')).toBeOnTheScreen();
  });

  it('tags the default as "padrão", a place still on it as "do padrão", and a place list not at all', async () => {
    const view = await render(
      <SettingsBox shown={shownOf([seat])} atPlace={false} onPress={jest.fn()} />,
    );
    expect(screen.getByText('padrão')).toBeOnTheScreen();
    await view.rerender(
      <SettingsBox shown={shownOf([seat], { fromDefault: true })} atPlace onPress={jest.fn()} />,
    );
    expect(screen.getByText('do padrão')).toBeOnTheScreen();
    await view.rerender(<SettingsBox shown={shownOf([seat])} atPlace onPress={jest.fn()} />);
    expect(screen.queryByText('padrão')).not.toBeOnTheScreen();
    expect(screen.queryByText('do padrão')).not.toBeOnTheScreen();
  });
});
