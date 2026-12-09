import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { ACTION_CHANGE_GUARD_MS, LogSetFoot } from './LogSetFoot';

// The svg of an icon is hidden from accessibility.
const hidden = { includeHiddenElements: true };

type Action = Parameters<typeof LogSetFoot>[0]['action'];

const conclude: Action = { type: 'conclude' };

async function renderFoot(action: Action, props: Partial<Parameters<typeof LogSetFoot>[0]> = {}) {
  const onPress = jest.fn();
  const view = await render(
    <LogSetFoot action={action} color={colors.accent} enabled onPress={onPress} {...props} />,
  );
  return { onPress, ...view };
}

describe('LogSetFoot', () => {
  // The guard reads `Date.now` through `footClock`; a test moves it by itself.
  let now: jest.SpyInstance<number, []>;
  let at = 1_000_000;
  beforeEach(() => {
    at = 1_000_000;
    now = jest.spyOn(Date, 'now').mockImplementation(() => at);
  });
  afterEach(() => now.mockRestore());

  it.each<[string, Action, string, string]>([
    ['Concluir série', { type: 'conclude' }, 'check', 'foot-icon-check'],
    ['Salvar correção', { type: 'saveCorrection' }, 'check', 'foot-icon-check'],
    ['Iniciar cronômetro', { type: 'startStopwatch' }, 'play', 'foot-icon-play'],
    ['Parar', { type: 'stopStopwatch' }, 'stop', 'foot-icon-stop'],
  ])('writes "%s" with its icon', async (label, action, _icon, testID) => {
    await renderFoot(action);
    const button = screen.getByRole('button', { name: label });
    expect(within(button).getByText(label)).toBeOnTheScreen();
    expect(within(button).getByTestId(testID, hidden)).toBeOnTheScreen();
  });

  it('draws the button 56 high, with 18 pt text and a 20 pt icon, and keeps "Salvar correção" compact at 48', async () => {
    const first = await renderFoot(conclude);
    expect(screen.getByRole('button', { name: 'Concluir série' })).toHaveStyle({
      minHeight: 56,
      borderRadius: 14,
    });
    expect(screen.getByText('Concluir série')).toHaveStyle({ fontSize: 18 });
    expect(screen.getByTestId('foot-icon-check', hidden).props.width).toBe(20);
    await first.unmount();

    await renderFoot({ type: 'saveCorrection' });
    expect(screen.getByRole('button', { name: 'Salvar correção' })).toHaveStyle({
      minHeight: 48,
    });
    expect(screen.getByText('Salvar correção')).toHaveStyle({ fontSize: 16 });
    expect(screen.getByTestId('foot-icon-check', hidden).props.width).toBe(18);
  });

  it('fills the set actions with the kind fill colour and writes them in the contrasting ink', async () => {
    const view = await renderFoot(conclude, { color: colors.warmupSet });
    const warmupBtn = screen.getByRole('button', { name: 'Concluir série' });
    expect(warmupBtn).toHaveStyle({ backgroundColor: colors.warmupSetFill });
    expect(screen.getByText('Concluir série')).toHaveStyle({ color: colors.onWarmupSet });
    expect(screen.getByTestId('foot-icon-check', hidden).props.stroke).toBe(colors.onWarmupSet);
    await view.unmount();

    await renderFoot(conclude, { color: colors.workSet });
    const workBtn = screen.getByRole('button', { name: 'Concluir série' });
    expect(workBtn).toHaveStyle({ backgroundColor: colors.workSetFill });
    expect(screen.getByText('Concluir série')).toHaveStyle({ color: colors.onWorkSet });
    expect(screen.getByTestId('foot-icon-check', hidden).props.stroke).toBe(colors.onWorkSet);
  });

  it('writes "Próximo exercício ›" with the name under it, and says both to the screen reader', async () => {
    const { onPress } = await renderFoot(
      { type: 'nextExercise', position: 1 },
      { nextName: 'Voador' },
    );
    const button = screen.getByRole('button', { name: 'Próximo exercício, Voador' });
    expect(button).toHaveStyle({ backgroundColor: colors.accentFill });
    expect(within(button).getByText('Próximo exercício ›')).toHaveStyle({
      color: colors.onAccent,
    });
    expect(within(button).getByText('Voador')).toBeOnTheScreen();
    expect(screen.queryByTestId(/^foot-icon-/, hidden)).toBeNull();
    at += ACTION_CHANGE_GUARD_MS;
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('outlines "Encerrar treino" in the accent, and "Voltar" in the line colour', async () => {
    const finish = await renderFoot({ type: 'finish' });
    const end = screen.getByRole('button', { name: 'Encerrar treino' });
    expect(end).toHaveStyle({ borderColor: colors.accent, borderWidth: 1.5 });
    expect(end).not.toHaveStyle({ backgroundColor: colors.accent });
    expect(within(end).getByText('Encerrar treino')).toHaveStyle({ color: colors.accent });
    expect(within(end).getByTestId('foot-icon-finish', hidden)).toBeOnTheScreen();
    await finish.unmount();

    await renderFoot({ type: 'back' });
    const back = screen.getByRole('button', { name: 'Voltar' });
    expect(back).toHaveStyle({ borderColor: colors.line2 });
    expect(within(back).getByText('Voltar')).toHaveStyle({ color: colors.text });
    expect(within(back).getByTestId('foot-icon-back', hidden)).toBeOnTheScreen();
  });

  it('takes no press while disabled', async () => {
    const { onPress } = await renderFoot(conclude, { enabled: false });
    const button = screen.getByRole('button', { name: 'Concluir série' });
    expect(button).toBeDisabled();
    expect(button).toHaveStyle({ opacity: 0.4 });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  describe('the guard', () => {
    it('ignores presses for 500 ms after mounting, whatever the action', async () => {
      const actions: Action[] = [
        { type: 'conclude' },
        { type: 'saveCorrection' },
        { type: 'startStopwatch' },
        { type: 'stopStopwatch' },
        { type: 'nextExercise', position: 1 },
        { type: 'finish' },
        { type: 'back' },
      ];
      for (const action of actions) {
        at = 1_000_000;
        const { onPress, unmount } = await renderFoot(action, { nextName: 'Voador' });
        const button = screen.getByRole('button');
        at += 100;
        await fireEvent.press(button);
        at += ACTION_CHANGE_GUARD_MS - 100 - 1;
        await fireEvent.press(button);
        expect(onPress).not.toHaveBeenCalled();

        at += 1;
        await fireEvent.press(button);
        expect(onPress).toHaveBeenCalledTimes(1);
        await unmount();
      }
    });

    it('ignores presses for 500 ms after the action changes', async () => {
      const onPress = jest.fn();
      const props = { color: colors.accent, enabled: true, nextName: 'Voador', onPress };
      const view = await render(<LogSetFoot action={conclude} {...props} />);
      at += ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).toHaveBeenCalledTimes(1);

      await view.rerender(<LogSetFoot action={{ type: 'nextExercise', position: 1 }} {...props} />);
      const next = screen.getByRole('button', { name: 'Próximo exercício, Voador' });
      at += 100;
      await fireEvent.press(next);
      expect(onPress).toHaveBeenCalledTimes(1);

      at += ACTION_CHANGE_GUARD_MS - 100 - 1;
      await fireEvent.press(next);
      expect(onPress).toHaveBeenCalledTimes(1);

      at += 1;
      await fireEvent.press(next);
      expect(onPress).toHaveBeenCalledTimes(2);
    });

    it('draws nothing for the pad, and guards the action that comes back when it closes', async () => {
      const onPress = jest.fn();
      const props = { color: colors.accent, enabled: true, onPress };
      const view = await render(<LogSetFoot action={conclude} {...props} />);
      at += ACTION_CHANGE_GUARD_MS;
      await view.rerender(<LogSetFoot action={{ type: 'pad' }} {...props} />);
      expect(screen.queryByTestId('log-set-foot')).toBeNull();

      await view.rerender(<LogSetFoot action={conclude} {...props} />);
      at += 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).not.toHaveBeenCalled();
      at += ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('guards the foot for 500 ms when a sheet over it closes, whatever the action', async () => {
      const onPress = jest.fn();
      const props = { color: colors.accent, enabled: true, onPress };
      const view = await render(<LogSetFoot action={conclude} covered={false} {...props} />);
      at += ACTION_CHANGE_GUARD_MS;
      await view.rerender(<LogSetFoot action={conclude} covered {...props} />);
      // The foot is drawn under the sheet, and opening the sheet starts nothing.
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).toHaveBeenCalledTimes(1);

      at += 10_000;
      await view.rerender(<LogSetFoot action={conclude} covered={false} {...props} />);
      at += 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      at += ACTION_CHANGE_GUARD_MS - 100 - 1;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).toHaveBeenCalledTimes(1);

      at += 1;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).toHaveBeenCalledTimes(2);
    });

    it('guards a foot that is not "Concluir série" the same way when the sheet closes', async () => {
      const onPress = jest.fn();
      const props = { color: colors.accent, enabled: true, onPress };
      const finish: Action = { type: 'finish' };
      const view = await render(<LogSetFoot action={finish} covered {...props} />);
      at += ACTION_CHANGE_GUARD_MS;
      await view.rerender(<LogSetFoot action={finish} covered={false} {...props} />);
      at += 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Encerrar treino' }));
      expect(onPress).not.toHaveBeenCalled();
    });

    it('guards nothing while no sheet comes and goes over it', async () => {
      const onPress = jest.fn();
      const props = { color: colors.accent, enabled: true, onPress };
      const view = await render(<LogSetFoot action={conclude} covered={false} {...props} />);
      at += ACTION_CHANGE_GUARD_MS;
      await view.rerender(<LogSetFoot action={conclude} covered={false} {...props} />);
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('does not guard a new action of the same type', async () => {
      const onPress = jest.fn();
      const props = { color: colors.accent, enabled: true, onPress };
      const view = await render(<LogSetFoot action={conclude} {...props} />);
      at += ACTION_CHANGE_GUARD_MS;
      await view.rerender(<LogSetFoot action={{ type: 'conclude' }} {...props} />);
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });

  describe('parts and the short pause', () => {
    const props = (onPress: jest.Mock) => ({ color: colors.workSet, enabled: true, onPress });

    it('says "Concluir 2ª parte", and "Concluir série" on the last part', async () => {
      const view = await renderFoot({ type: 'concludePart', ordinal: 2, last: false });
      expect(screen.getByRole('button', { name: 'Concluir 2ª parte' })).toBeOnTheScreen();
      await view.rerender(
        <LogSetFoot
          action={{ type: 'concludePart', ordinal: 3, last: true }}
          {...props(jest.fn())}
        />,
      );
      expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    });

    it('says "Encerrar a série" with the parts it leaves out on a second line (mockup 243)', async () => {
      await renderFoot({ type: 'endSet', leftOut: [3, 4] }, { color: colors.workSet });
      const button = screen.getByRole('button', {
        name: 'Encerrar a série, sem a 3ª e a 4ª parte',
      });
      expect(within(button).getByText('Encerrar a série')).toBeOnTheScreen();
      expect(within(button).getByText('sem a 3ª e a 4ª parte')).toBeOnTheScreen();
      expect(button).toHaveStyle({ backgroundColor: colors.workSetFill });
    });

    it('says "Digitar as repetições" or "Digitar a carga" with the keyboard icon', async () => {
      const view = await renderFoot({ type: 'typePart', field: 'reps' });
      expect(screen.getByRole('button', { name: 'Digitar as repetições' })).toBeOnTheScreen();
      expect(
        screen.getByTestId('foot-icon-keyboard', { includeHiddenElements: true }),
      ).toBeTruthy();
      await view.rerender(
        <LogSetFoot action={{ type: 'typePart', field: 'load' }} {...props(jest.fn())} />,
      );
      expect(screen.getByRole('button', { name: 'Digitar a carga' })).toBeOnTheScreen();
    });

    it('outlines "Pular a pausa" in the kind colour, with its arrows after the words', async () => {
      await renderFoot({ type: 'skipPause' }, { color: colors.workSet });
      const button = screen.getByRole('button', { name: 'Pular a pausa' });
      expect(button).toHaveStyle({ borderColor: colors.workSet, borderWidth: 1.5 });
      expect(within(button).getByText('Pular a pausa')).toHaveStyle({ color: colors.workSet });
      expect(screen.getByTestId('foot-icon-chevrons-right', hidden)).toBeOnTheScreen();
    });

    it('two presses 100 ms apart conclude one part and skip nothing', async () => {
      const onPress = jest.fn();
      const view = await render(
        <LogSetFoot
          action={{ type: 'concludePart', ordinal: 1, last: false }}
          {...props(onPress)}
        />,
      );
      at += ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir 1ª parte' }));
      await view.rerender(<LogSetFoot action={{ type: 'skipPause' }} {...props(onPress)} />);
      at += 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Pular a pausa' }));
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('guards the next part of a set with no pause, such as a drop set', async () => {
      const onPress = jest.fn();
      const view = await render(
        <LogSetFoot
          action={{ type: 'concludePart', ordinal: 1, last: false }}
          {...props(onPress)}
        />,
      );
      at += ACTION_CHANGE_GUARD_MS;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir 1ª parte' }));
      await view.rerender(
        <LogSetFoot
          action={{ type: 'concludePart', ordinal: 2, last: false }}
          {...props(onPress)}
        />,
      );
      at += 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Concluir 2ª parte' }));
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });
});
