import { fireEvent, render, screen } from '@testing-library/react-native';

import type { MachineSetting, ShownSettings } from '@/domain/machineSettings';

import { SettingsBox, SettingsCount, settingsCountLabel } from './SettingsBox';

const seat: MachineSetting = { name: 'Altura do banco', value: '4' };
const back: MachineSetting = { name: 'Encosto', value: '2' };
const grip: MachineSetting = { name: 'Pegada', value: 'neutra' };

function shownOf(settings: MachineSetting[], flags: Partial<ShownSettings> = {}): ShownSettings {
  return { settings, fromDefault: false, leftEmpty: false, ...flags };
}

describe('settingsCountLabel', () => {
  it('counts the settings, singular for one, and says why there are none (mockup 211)', () => {
    expect(settingsCountLabel(8, false)).toBe('8 ajustes');
    expect(settingsCountLabel(1, false)).toBe('1 ajuste');
    expect(settingsCountLabel(0, false)).toBe('nenhum ajuste anotado');
    expect(settingsCountLabel(0, true)).toBe('nenhum ajuste neste local');
  });
});

describe('SettingsCount', () => {
  it('shows only how many settings there are, not their values', async () => {
    const view = await render(<SettingsCount settings={[seat, back, grip]} />);
    expect(screen.getByText('3 ajustes')).toBeOnTheScreen();
    expect(screen.queryByText(/Altura do banco/)).not.toBeOnTheScreen();
    await view.rerender(<SettingsCount settings={[]} />);
    expect(screen.getByText('nenhum ajuste anotado')).toBeOnTheScreen();
    await view.rerender(<SettingsCount settings={[]} leftEmpty />);
    expect(screen.getByText('nenhum ajuste neste local')).toBeOnTheScreen();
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

  it('shows the count instead of the values, also with many (mockup 211)', async () => {
    const many = Array.from({ length: 8 }, (_, index) => ({
      name: `Ajuste ${index + 1}`,
      value: '1',
    }));
    await render(<SettingsBox shown={shownOf(many)} atPlace onPress={jest.fn()} />);
    expect(screen.getByText('8 ajustes')).toBeOnTheScreen();
    expect(screen.queryByText(/Ajuste 1/)).not.toBeOnTheScreen();
  });

  it('says "nenhum ajuste neste local" for a place left empty', async () => {
    await render(
      <SettingsBox shown={shownOf([], { leftEmpty: true })} atPlace onPress={jest.fn()} />,
    );
    expect(screen.getByText('nenhum ajuste neste local')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Ajustes do aparelho: nenhum ajuste neste local' }),
    ).toBeOnTheScreen();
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
