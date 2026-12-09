import { fireEvent, render, screen } from '@testing-library/react-native';

import { CutText } from './CutText';

const HIDDEN = { includeHiddenElements: true };
const lines = (count: number) => ({
  nativeEvent: { lines: Array.from({ length: count }, () => ({ width: 100 })) },
});

describe('CutText (mockup 223)', () => {
  it('is not cut before it is measured', async () => {
    const onCutChange = jest.fn();
    await render(
      <CutText variant="body" numberOfLines={2} onCutChange={onCutChange} testID="t">
        Supino reto
      </CutText>,
    );
    expect(onCutChange).not.toHaveBeenCalledWith(true);
    expect(screen.getByTestId('t')).toHaveProp('numberOfLines', 2);
  });

  it('says it is cut when the whole text takes more lines than it has', async () => {
    const onCutChange = jest.fn();
    await render(
      <CutText variant="body" numberOfLines={2} onCutChange={onCutChange} testID="t">
        Um nome muito longo
      </CutText>,
    );
    await fireEvent(screen.getByTestId('t-measure', HIDDEN), 'textLayout', lines(3));
    expect(onCutChange).toHaveBeenLastCalledWith(true);
  });

  it('says it is no longer cut when a new text fits', async () => {
    const onCutChange = jest.fn();
    const show = (text: string) => (
      <CutText variant="body" numberOfLines={2} onCutChange={onCutChange} testID="t">
        {text}
      </CutText>
    );
    await render(show('Um nome muito longo'));
    await fireEvent(screen.getByTestId('t-measure', HIDDEN), 'textLayout', lines(3));
    await screen.rerender(show('Curto'));
    await fireEvent(screen.getByTestId('t-measure', HIDDEN), 'textLayout', lines(1));
    expect(onCutChange).toHaveBeenLastCalledWith(false);
  });

  it('draws no hidden copy when nobody listens', async () => {
    await render(
      <CutText variant="body" numberOfLines={2} testID="t">
        Supino reto
      </CutText>,
    );
    expect(screen.queryByTestId('t-measure', HIDDEN)).not.toBeOnTheScreen();
  });
});
