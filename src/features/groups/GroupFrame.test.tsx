import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';

import { GroupFrame } from './GroupFrame';

const layout = (width: number) => ({ nativeEvent: { layout: { width, height: 16, x: 0, y: 0 } } });
const hidden = { includeHiddenElements: true };

describe('GroupFrame caption (mockup 251 · Tela 2)', () => {
  it('says "N exercícios · sem descanso" when it fits, and only "N exercícios" when not', async () => {
    await renderWithProviders(
      <GroupFrame kind="giant_set" count={6}>
        <Text>a</Text>
      </GroupFrame>,
    );
    await fireEvent(screen.getByTestId('group-caption'), 'layout', layout(200));
    await fireEvent(screen.getByTestId('group-caption-measure-0', hidden), 'layout', layout(150));
    await fireEvent(screen.getByTestId('group-caption-measure-1', hidden), 'layout', layout(70));
    expect(screen.getByText('6 exercícios · sem descanso')).toBeOnTheScreen();

    await fireEvent(screen.getByTestId('group-caption'), 'layout', layout(120));
    expect(screen.getByText('6 exercícios')).toBeOnTheScreen();
    expect(screen.queryByText('6 exercícios · sem descanso')).not.toBeOnTheScreen();
    // The screen reader still hears the whole text.
    expect(screen.getByLabelText('Série gigante, 6 exercícios · sem descanso')).toBeOnTheScreen();
  });

  it('draws a given caption as it is', async () => {
    await renderWithProviders(
      <GroupFrame kind="bi_set" count={2} caption="volta 2 de 4">
        <Text>a</Text>
      </GroupFrame>,
    );
    expect(screen.getByText('volta 2 de 4')).toBeOnTheScreen();
    expect(screen.queryByTestId('group-caption')).not.toBeOnTheScreen();
  });
});
