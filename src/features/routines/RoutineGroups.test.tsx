import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { RoutineGroups } from './RoutineGroups';

describe('RoutineGroups (mockup 188 · option 1)', () => {
  it('draws each group with the same tag as the rest of the app', async () => {
    await render(<RoutineGroups groups={['Peito', 'Ombros']} />);

    expect(screen.getAllByTestId('tag')).toHaveLength(2);
    expect(screen.getByText('Peito')).toHaveStyle({ color: colors.textSecondary });
    expect(screen.getByText('Ombros')).toHaveStyle({ color: colors.textSecondary });
  });
});
