import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { EmptyState } from './EmptyState';

it('shows the title and the message', async () => {
  await render(
    <EmptyState
      icon="chart"
      title="Nenhum treino por aqui ainda"
      message="Os treinos aparecem aqui depois de encerrados."
    />,
  );
  expect(screen.getByText('Nenhum treino por aqui ainda')).toHaveStyle({ textAlign: 'center' });
  expect(screen.getByText('Os treinos aparecem aqui depois de encerrados.')).toHaveStyle({
    color: colors.textSecondary,
    textAlign: 'center',
  });
});

it('leaves out the message when there is none', async () => {
  await render(<EmptyState icon="dumbbell" title="Este exercício ainda não foi feito" />);
  expect(screen.getByText('Este exercício ainda não foi feito')).toBeOnTheScreen();
  expect(screen.queryByText('Os treinos aparecem aqui depois de encerrados.')).toBeNull();
});
