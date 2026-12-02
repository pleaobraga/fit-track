import { renderHook } from '@testing-library/react-native';

import {
  deliverPickedIds,
  notifyExerciseCreated,
  parseExclude,
  subscribeExerciseCreated,
  usePickerResult,
} from './pickerResult';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockReset());

describe('usePickerResult', () => {
  it('opens the picker with the mode and the excluded ids', async () => {
    const { result } = await renderHook(() => usePickerResult(jest.fn()));

    result.current.open({ mode: 'multiple', exclude: ['a', 'b'] });

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'multiple', exclude: 'a,b' },
    });
  });

  it('leaves the exclude parameter out when nothing is excluded', async () => {
    const { result } = await renderHook(() => usePickerResult(jest.fn()));

    result.current.open({ mode: 'single', exclude: [] });

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'single' },
    });
  });

  it('passes the note of the excluded rows to the picker only when given', async () => {
    const { result } = await renderHook(() => usePickerResult(jest.fn()));

    result.current.open({
      mode: 'single',
      exclude: ['a'],
      title: 'Escolher exercício',
      excludedNote: 'medido por tempo',
    });
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/pick-exercise',
      params: {
        mode: 'single',
        title: 'Escolher exercício',
        excludedNote: 'medido por tempo',
        exclude: 'a',
      },
    });

    result.current.open({ mode: 'single', exclude: ['a'], title: 'Escolher exercício' });
    expect(Object.keys(mockPush.mock.lastCall?.[0].params ?? {})).toEqual([
      'mode',
      'title',
      'exclude',
    ]);
  });

  it('passes the title to the picker only when given', async () => {
    const { result } = await renderHook(() => usePickerResult(jest.fn()));

    result.current.open({ mode: 'single', exclude: ['a'], title: 'Escolher exercício' });
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'single', title: 'Escolher exercício', exclude: 'a' },
    });

    result.current.open({ mode: 'single', exclude: [], title: 'Escolher exercício' });
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'single', title: 'Escolher exercício' },
    });

    // The two cases of today stay exactly as they were: no `title` key at all.
    result.current.open({ mode: 'multiple', exclude: ['a', 'b'] });
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'multiple', exclude: 'a,b' },
    });
    expect(Object.keys(mockPush.mock.lastCall?.[0].params ?? {})).toEqual(['mode', 'exclude']);
    result.current.open({ mode: 'single', exclude: [] });
    expect(Object.keys(mockPush.mock.lastCall?.[0].params ?? {})).toEqual(['mode']);
  });

  it('delivers the ids to the opener once', async () => {
    const onPick = jest.fn();
    const { result } = await renderHook(() => usePickerResult(onPick));
    result.current.open({ mode: 'multiple', exclude: [] });

    deliverPickedIds(['x', 'y']);
    deliverPickedIds(['z']);

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith(['x', 'y']);
  });

  it('calls the latest callback of the opener', async () => {
    const first = jest.fn();
    const second = jest.fn();
    const { result, rerender } = await renderHook(
      ({ onPick }: { onPick: (ids: string[]) => void }) => usePickerResult(onPick),
      { initialProps: { onPick: first } },
    );
    result.current.open({ mode: 'multiple', exclude: [] });
    await rerender({ onPick: second });

    deliverPickedIds(['x']);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(['x']);
  });

  it('forgets the opener when it unmounts', async () => {
    const onPick = jest.fn();
    const { result, unmount } = await renderHook(() => usePickerResult(onPick));
    result.current.open({ mode: 'multiple', exclude: [] });

    await unmount();
    deliverPickedIds(['x']);

    expect(onPick).not.toHaveBeenCalled();
  });

  it('does nothing when no opener is registered', () => {
    expect(() => deliverPickedIds(['x'])).not.toThrow();
  });
});

describe('parseExclude', () => {
  it('splits the ids and ignores an absent or empty parameter', () => {
    expect(parseExclude('a,b')).toEqual(['a', 'b']);
    expect(parseExclude('')).toEqual([]);
    expect(parseExclude(undefined)).toEqual([]);
  });
});

describe('exercise created notification', () => {
  it('reaches the listeners until they stop listening', () => {
    const listener = jest.fn();
    const stop = subscribeExerciseCreated(listener);

    notifyExerciseCreated('a');
    stop();
    notifyExerciseCreated('b');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith('a');
  });
});
