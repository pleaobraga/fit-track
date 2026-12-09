import { fireEvent, render, screen } from '@testing-library/react-native';

import { applyParts, toggleExtra, toggleWay } from '@/domain/techniques/ops';
import type { Technique } from '@/domain/techniques/types';

import { TechniqueSheet } from './TechniqueSheet';

const numbers = { plannedLoadGrams: 60_000, plannedReps: 10, loadGrams: null, reps: null };
const pauseDefaults = { rest_pause: 15, myo_reps: 10, cluster: 20 };

async function open(technique: Technique | null, initialTab?: 'parts' | 'extras' | 'ways') {
  const onChange = jest.fn();
  const onClose = jest.fn();
  await render(
    <TechniqueSheet
      visible
      technique={technique}
      numbers={numbers}
      title="Técnica da 2ª série"
      subtitle="Agachamento livre · trabalho"
      pauseDefaults={pauseDefaults}
      initialTab={initialTab}
      onChange={onChange}
      onClose={onClose}
    />,
  );
  return { onChange, onClose };
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));
const pronto = () => fireEvent.press(screen.getByRole('button', { name: 'Pronto' }));

describe('TechniqueSheet', () => {
  it('turns a plain set into three rest-pause parts, the first with its numbers', async () => {
    const { onChange, onClose } = await open(null);
    expect(screen.getByText('Técnica da 2ª série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Sem partes' })).toBeChecked();
    await press('Rest-pause');
    expect(
      screen.getByText('Mesma carga, com pausas curtas, até não sair mais nenhuma.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('15 s')).toBeOnTheScreen();
    await pronto();
    const technique = onChange.mock.calls[0]![0] as Technique;
    expect(technique.parts?.kind).toBe('rest_pause');
    expect(technique.parts?.items).toHaveLength(3);
    expect(technique.parts?.items[0]).toMatchObject({ plannedLoadGrams: 60_000, plannedReps: 10 });
    expect(onClose).toHaveBeenCalled();
  });

  it('changes the pause in 5 s steps, and shows none for a drop set', async () => {
    const { onChange } = await open(null);
    await press('Rest-pause');
    await fireEvent.press(screen.getByRole('button', { name: 'Aumentar pausa curta' }));
    expect(screen.getByText('20 s')).toBeOnTheScreen();
    await press('Drop set');
    expect(screen.queryByText('Pausa curta')).not.toBeOnTheScreen();
    await pronto();
    expect((onChange.mock.calls[0]![0] as Technique).parts?.kind).toBe('drop_set');
  });

  it('takes the parts off with "Sem partes"', async () => {
    const { onChange } = await open(applyParts(null, 'rest_pause', numbers));
    await press('Sem partes');
    await pronto();
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('shows "Tirar tudo" only when there is something, and it empties the technique', async () => {
    await open(null);
    expect(screen.queryByText('Tirar tudo')).not.toBeOnTheScreen();
    await press('Drop set');
    expect(screen.getByText('Tirar tudo')).toBeOnTheScreen();
  });

  it('gives null after "Tirar tudo"', async () => {
    const full = toggleWay(toggleExtra(applyParts(null, 'cluster', numbers), 'partials'), 'peak');
    const { onChange } = await open(full);
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar tudo' }));
    await pronto();
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('counts what is on in the tabs', async () => {
    await open(toggleWay(toggleExtra(toggleExtra(null, 'partials'), 'forced'), 'peak'));
    expect(screen.getByText('Extras · 2')).toBeOnTheScreen();
    expect(screen.getByText('Execução · 1')).toBeOnTheScreen();
  });

  it('discards the copy when closed by the backdrop', async () => {
    const { onChange, onClose } = await open(null);
    await press('Myo-reps');
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(onClose).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ticks an extra on its tab', async () => {
    const { onChange } = await open(null, 'extras');
    await press('Isometria no fim');
    await pronto();
    expect((onChange.mock.calls[0]![0] as Technique).extras).toEqual([
      { kind: 'isometric', plannedAmount: null, amount: null },
    ]);
  });

  it('shows 10-0-10-0 for super lenta, the seconds of a way and the four numbers of the cadência', async () => {
    const { onChange } = await open(null, 'ways');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Super lenta' }));
    expect(screen.getByText('10-0-10-0')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Pico de contração' }));
    expect(screen.getByText('2 s')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Aumentar Pico de contração' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Cadência' }));
    await fireEvent.press(
      screen.getByRole('button', { name: 'Mais 1 segundo na fase 2 da cadência' }),
    );
    await pronto();
    expect((onChange.mock.calls[0]![0] as Technique).ways).toEqual([
      { kind: 'super_slow', tempo: [10, 0, 10, 0] },
      { kind: 'peak', seconds: 3 },
      { kind: 'tempo', tempo: [3, 1, 1, 0] },
    ]);
  });
});
