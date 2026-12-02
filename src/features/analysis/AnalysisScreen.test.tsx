import { fireEvent, screen, within } from '@testing-library/react-native';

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
  it('opens on the workouts, with the selector of four options', async () => {
    await renderWithProviders(<AnalysisScreen />);

    expect(screen.getByText('Análises')).toBeOnTheScreen();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(radios.map((radio) => within(radio).getByText(/./).props.children)).toEqual([
      'Treinos',
      'Exercícios',
      'Semana',
      'Simulador',
    ]);
    expect(screen.getByRole('radio', { name: 'Treinos' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Exercícios' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Semana' })).not.toBeChecked();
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

  it('shows the week of today under "Semana"', async () => {
    await renderWithProviders(<AnalysisScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Semana' }));

    expect(screen.getByRole('radio', { name: 'Semana' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Treinos' })).not.toBeChecked();
    expect(screen.getByText('esta semana')).toBeOnTheScreen();
    expect(screen.getByText('Nenhum treino nesta semana.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Todos' })).not.toBeOnTheScreen();
  });

  it('keeps the chosen week while the tab lives', async () => {
    await renderWithProviders(<AnalysisScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Semana' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(screen.getByText('semana passada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Treinos' }));
    expect(screen.queryByText('semana passada')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Semana' }));

    expect(screen.getByText('semana passada')).toBeOnTheScreen();
    expect(screen.queryByText('esta semana')).not.toBeOnTheScreen();
  });

  it('draws the four options of the selector dense', async () => {
    await renderWithProviders(<AnalysisScreen />);

    expect(screen.getByRole('radio', { name: 'Exercícios' })).toHaveStyle({ paddingHorizontal: 2 });
    expect(screen.getByText('Exercícios').props.numberOfLines).toBe(1);
  });

  it('is a tab screen and leaves the bottom to the tab bar', async () => {
    await renderWithProviders(<AnalysisScreen />);

    expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({ bottom: 'off' });
  });
});
