import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';

import { PartsRepsField } from './PartsRepsField';

const layout = (width: number) => ({ nativeEvent: { layout: { width, height: 48, x: 0, y: 0 } } });

async function show() {
  await renderWithProviders(
    <PartsRepsField label="Trabalho 1" sum="12+10+8+8+6+6+5+100" total={155} parts={8} />,
  );
}

describe('PartsRepsField (mockup 247 · Tela 3)', () => {
  it('shows the sum of the parts until it is measured', async () => {
    await show();
    expect(screen.getByLabelText('Repetições do Trabalho 1')).toHaveProp(
      'value',
      '12+10+8+8+6+6+5+100',
    );
    expect(screen.queryByText('em 8 partes')).not.toBeOnTheScreen();
  });

  it('keeps the sum when it fits the field', async () => {
    await show();
    await fireEvent(screen.getByTestId('parts-reps-field'), 'layout', layout(79));
    await fireEvent(
      screen.getByTestId('parts-reps-measure', { includeHiddenElements: true }),
      'layout',
      layout(61),
    );
    expect(screen.getByLabelText('Repetições do Trabalho 1')).toHaveProp(
      'value',
      '12+10+8+8+6+6+5+100',
    );
  });

  it('shows the total and "em N partes" when the sum does not fit', async () => {
    await show();
    await fireEvent(screen.getByTestId('parts-reps-field'), 'layout', layout(79));
    await fireEvent(
      screen.getByTestId('parts-reps-measure', { includeHiddenElements: true }),
      'layout',
      layout(130),
    );
    expect(screen.getByText('155')).toBeOnTheScreen();
    expect(screen.getByText('em 8 partes')).toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições do Trabalho 1: 155 em 8 partes')).toBeOnTheScreen();
  });
});
