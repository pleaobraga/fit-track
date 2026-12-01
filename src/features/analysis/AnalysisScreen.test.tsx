import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';

import AnalysisScreen from './AnalysisScreen';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: jest.fn() }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

describe('AnalysisScreen', () => {
  it('opens on the workouts, with the selector of three options', async () => {
    await renderWithProviders(<AnalysisScreen />);

    expect(screen.getByText('Análises')).toBeOnTheScreen();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Treinos' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Exercícios' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Simulador' })).not.toBeChecked();
    // The history is what the first option shows.
    expect(screen.getByRole('button', { name: 'Todos' })).toBeOnTheScreen();
    expect(screen.getByText('Nenhum treino por aqui ainda')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Simulador' }));
    expect(screen.getByRole('radio', { name: 'Simulador' })).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Todos' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Treinos' }));
    expect(screen.getByRole('button', { name: 'Todos' })).toBeOnTheScreen();
  });

  it('keeps the chosen filter of the history while the tab lives', async () => {
    await renderWithProviders(<AnalysisScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Não concluídos' }));

    await fireEvent.press(screen.getByRole('radio', { name: 'Exercícios' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Treinos' }));

    expect(screen.getByRole('button', { name: 'Não concluídos' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Todos' })).not.toBeSelected();
    expect(screen.getByText('Nenhum treino não concluído')).toBeOnTheScreen();
  });

  it('is a tab screen and leaves the bottom to the tab bar', async () => {
    await renderWithProviders(<AnalysisScreen />);

    expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({ bottom: 'off' });
  });
});
