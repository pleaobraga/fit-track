import { act, renderHook } from '@testing-library/react-native';

import { ValidationError } from '@/db/types';
import { reportError } from '@/errors/reportError';
import { useToast } from '@/ui/toast/useToast';

import { useAttempt } from './useAttempt';

jest.mock('@/errors/reportError', () => ({ reportError: jest.fn() }));
jest.mock('@/ui/toast/useToast', () => ({ useToast: jest.fn() }));

const show = jest.fn();
const warn = jest.fn();
beforeEach(() => {
  jest.mocked(reportError).mockReset();
  show.mockReset();
  warn.mockReset();
  jest.mocked(useToast).mockReturnValue({ show, warn, showError: jest.fn() });
});

async function attemptHook() {
  const { result } = await renderHook(() => useAttempt('Tela de teste'));
  return result;
}

describe('useAttempt', () => {
  it('returns true and tells nothing when the work succeeds', async () => {
    const result = await attemptHook();
    const work = jest.fn();

    let done = false;
    await act(async () => {
      done = result.current('fazer algo', work);
    });

    expect(done).toBe(true);
    expect(work).toHaveBeenCalledTimes(1);
    expect(show).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('shows a refused rule as an aviso with its own message and returns false', async () => {
    const result = await attemptHook();

    let done = true;
    await act(async () => {
      done = result.current('fazer algo', () => {
        throw new ValidationError('exercise', 'Não pode.');
      });
    });

    expect(done).toBe(false);
    expect(warn).toHaveBeenCalledWith({ message: 'Não pode.' });
    expect(show).not.toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('reports any other error with the screen and the action and returns false', async () => {
    const result = await attemptHook();
    const failure = new Error('boom');

    let done = true;
    await act(async () => {
      done = result.current('fazer algo', () => {
        throw failure;
      });
    });

    expect(done).toBe(false);
    expect(reportError).toHaveBeenCalledWith(failure, {
      screen: 'Tela de teste',
      action: 'fazer algo',
    });
    expect(show).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
