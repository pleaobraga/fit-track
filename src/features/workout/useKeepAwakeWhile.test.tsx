import { fireEvent, screen } from '@testing-library/react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { useKeepAwakeWhile } from './useKeepAwakeWhile';

const activate = jest.mocked(activateKeepAwakeAsync);
const deactivate = jest.mocked(deactivateKeepAwake);

function Probe({ active }: { active: boolean }) {
  useKeepAwakeWhile(active);
  return null;
}

// Rendering again replaces the providers too, so the error test flips `active` from inside them.
function Host() {
  const [active, setActive] = useState(false);
  return (
    <>
      <Pressable accessibilityLabel="Alternar" onPress={() => setActive((value) => !value)} />
      <Probe active={active} />
    </>
  );
}

beforeEach(() => {
  activate.mockClear();
  deactivate.mockClear();
});

describe('useKeepAwakeWhile', () => {
  it('keeps the screen on while active and lets it go when inactive or unmounted', async () => {
    const view = await renderWithProviders(<Probe active={false} />);
    expect(activate).not.toHaveBeenCalled();
    expect(deactivate).not.toHaveBeenCalled();

    await view.rerender(<Probe active />);
    expect(activate).toHaveBeenCalledTimes(1);
    expect(activate).toHaveBeenCalledWith('stopwatch');
    expect(deactivate).not.toHaveBeenCalled();

    await view.rerender(<Probe active={false} />);
    expect(activate).toHaveBeenCalledTimes(1);
    expect(deactivate).toHaveBeenCalledTimes(1);
    expect(deactivate).toHaveBeenCalledWith('stopwatch');

    await view.rerender(<Probe active />);
    await view.unmount();
    expect(activate).toHaveBeenCalledTimes(2);
    expect(deactivate).toHaveBeenCalledTimes(2);
  });

  it('reports a failure to keep the screen on, and to let it go, without throwing', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    activate.mockRejectedValueOnce(new Error('no activity'));
    const view = await renderWithProviders(<Host />);

    await fireEvent.press(screen.getByLabelText('Alternar'));
    expect(listErrors(view.db)[0]).toMatchObject({
      screen: 'Registrar série',
      action: 'manter a tela acesa',
      message: 'no activity',
    });

    // Letting it go fails while the providers are still mounted: after an unmount the error
    // sink is gone and nothing would reach the log.
    deactivate.mockRejectedValueOnce(new Error('no window'));
    await fireEvent.press(screen.getByLabelText('Alternar'));
    expect(listErrors(view.db)[0]).toMatchObject({
      action: 'manter a tela acesa',
      message: 'no window',
    });
    expect(listErrors(view.db)).toHaveLength(2);
  });
});
