import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { formatPause, PauseClock } from './PauseClock';
import { PauseSecondsSheet } from './PauseSecondsSheet';

describe('PauseClock', () => {
  it('writes minutes and two-digit seconds, rounding up', () => {
    expect(formatPause(12)).toBe('0:12');
    expect(formatPause(11.2)).toBe('0:12');
    expect(formatPause(75)).toBe('1:15');
    expect(formatPause(-1)).toBe('0:00');
  });

  it('shows the seconds left in the work colour and what comes next', async () => {
    await render(<PauseClock secondsLeft={12} next="2ª parte · 60 kg × 4" />);
    expect(screen.getByText('PAUSA CURTA')).toBeOnTheScreen();
    expect(screen.getByText('0:12')).toHaveStyle({ color: colors.workSet, fontSize: 80 });
    expect(screen.getByText('a seguir: 2ª parte · 60 kg × 4')).toBeOnTheScreen();
  });
});

describe('PauseSecondsSheet', () => {
  const rows = [
    { key: 'rest_pause', label: 'Rest-pause', caption: 'entre as partes da série', seconds: 15 },
    { key: 'cluster', label: 'Cluster', seconds: 120 },
  ];

  it('steps 5 s at a time and stops at 2 min', async () => {
    const onChange = jest.fn();
    await render(
      <PauseSecondsSheet
        visible
        title="Pausa curta"
        rows={rows}
        onChange={onChange}
        onClose={jest.fn()}
      />,
    );
    expect(screen.getByText('15 s')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Mais 5 segundos em Rest-pause' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Menos 5 segundos em Rest-pause' }));
    expect(onChange.mock.calls).toEqual([
      ['rest_pause', 20],
      ['rest_pause', 10],
    ]);
    expect(screen.getByRole('button', { name: 'Mais 5 segundos em Cluster' })).toBeDisabled();
  });

  it('closes on "Pronto"', async () => {
    const onClose = jest.fn();
    await render(
      <PauseSecondsSheet
        visible
        title="Pausa curta"
        rows={rows}
        onChange={jest.fn()}
        onClose={onClose}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Pronto' }));
    expect(onClose).toHaveBeenCalled();
  });
});
