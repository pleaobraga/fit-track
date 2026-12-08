import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { FullTextProvider, useFullText, type FullText } from './FullTextProvider';

const EX120 =
  'Desenvolvimento de ombros com halteres sentado no banco inclinado a setenta graus, pegada neutra, com pausa de dois segundos';
const GRP60 = 'Músculos estabilizadores profundos do core e da lombar baixa';

function Opener({ text }: { text: FullText }) {
  const open = useFullText();
  return (
    <Pressable accessibilityRole="button" onPress={() => open(text)}>
      <Text>abrir</Text>
    </Pressable>
  );
}

async function openWith(text: FullText, bottom?: number) {
  const ui = (
    <FullTextProvider>
      <Opener text={text} />
    </FullTextProvider>
  );
  await render(
    bottom === undefined ? (
      ui
    ) : (
      <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom, left: 0 }}>
        {ui}
      </SafeAreaInsetsContext.Provider>
    ),
  );
  await fireEvent.press(screen.getByRole('button', { name: 'abrir' }));
}

describe('FullTextSheet (mockup 223 · Tela 2)', () => {
  it('shows the kind, the whole name and the whole group', async () => {
    await openWith({ kind: 'exercise', name: EX120, group: GRP60 });

    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
    expect(screen.getByText(EX120)).not.toHaveProp('numberOfLines', expect.any(Number));
    expect(screen.getByText(GRP60)).not.toHaveProp('numberOfLines', expect.any(Number));
    // The backdrop also closes, with the same name; the button is the one with its text.
    expect(screen.getByText('Fechar')).toBeOnTheScreen();
  });

  it('closes with "Fechar"', async () => {
    await openWith({ kind: 'exercise', name: EX120 });
    await fireEvent.press(screen.getByText('Fechar'));
    expect(screen.queryByText(EX120)).not.toBeOnTheScreen();
  });

  it('closes with the backdrop', async () => {
    await openWith({ kind: 'exercise', name: EX120 });
    await fireEvent.press(screen.getByTestId('full-text-backdrop'));
    expect(screen.queryByText(EX120)).not.toBeOnTheScreen();
  });

  it('closes with the back button', async () => {
    await openWith({ kind: 'exercise', name: EX120 });
    await fireEvent(screen.getByTestId('full-text-modal'), 'requestClose');
    expect(screen.queryByText(EX120)).not.toBeOnTheScreen();
  });

  it('shows a routine with its variation tag', async () => {
    await openWith({ kind: 'routine', parts: { name: 'Ficha de hipertrofia', variation: 'A1' } });
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
    expect(screen.getByText('Ficha de hipertrofia')).not.toHaveProp(
      'numberOfLines',
      expect.any(Number),
    );
    expect(screen.getByText('A1')).toBeOnTheScreen();
  });

  it('shows a place', async () => {
    await openWith({ kind: 'place', name: 'Academia do condomínio' });
    expect(screen.getByText('LOCAL')).toBeOnTheScreen();
    expect(screen.getByText('Academia do condomínio')).toBeOnTheScreen();
  });

  it('shows a muscle group', async () => {
    await openWith({ kind: 'group', name: GRP60 });
    expect(screen.getByText('GRUPO MUSCULAR')).toBeOnTheScreen();
    expect(screen.getByText(GRP60)).toBeOnTheScreen();
  });

  it('shows a setting with its value', async () => {
    await openWith({ kind: 'setting', name: 'Altura do banco', value: 'furo 4 de baixo' });
    expect(screen.getByText('AJUSTE DO APARELHO')).toBeOnTheScreen();
    expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
    expect(screen.getByText('furo 4 de baixo')).toBeOnTheScreen();
  });

  it('adds the bottom inset to its padding', async () => {
    await openWith({ kind: 'place', name: 'Casa' }, 48);
    const sheet = StyleSheet.flatten(screen.getByTestId('full-text-sheet').props.style);
    expect(sheet.paddingBottom).toBe(20 + 48);
  });

  it('scrolls a very long text inside the sheet, with no scroll bar', async () => {
    await openWith({ kind: 'exercise', name: EX120.repeat(20) });
    expect(screen.getByTestId('full-text-scroll')).toHaveProp(
      'showsVerticalScrollIndicator',
      false,
    );
    expect(StyleSheet.flatten(screen.getByTestId('full-text-sheet').props.style)).toMatchObject({
      maxHeight: '80%',
    });
  });

  it('does nothing outside a provider', async () => {
    await render(<Opener text={{ kind: 'place', name: 'Casa' }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'abrir' }));
    expect(screen.queryByText('LOCAL')).not.toBeOnTheScreen();
  });
});
