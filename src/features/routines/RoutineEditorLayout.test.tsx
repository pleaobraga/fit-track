import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { colors } from '@/theme/tokens';

import RoutineEditorLayout from './RoutineEditorLayout';

let mockParams: { id?: string | string[] } = {};
const mockStack = jest.fn();
jest.mock('expo-router', () => {
  const { useRoutineEditorContext: useEditor } =
    jest.requireActual<typeof import('./RoutineEditorContext')>('./RoutineEditorContext');
  const { Text: Label } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useLocalSearchParams: () => mockParams,
    // Reads the editor to prove the stack renders inside the provider, like the real screens.
    Stack: (props: object) => {
      mockStack(props);
      const editor = useEditor();
      return <Label>{`editing: ${editor.isNew ? 'new routine' : editor.draft.name}`}</Label>;
    },
  };
});

beforeEach(() => {
  mockParams = {};
  mockStack.mockReset();
});

describe('RoutineEditorLayout', () => {
  it('mounts the editor for the routine in the route and renders the stack inside it', async () => {
    const db = seededDb();
    mockParams = { id: saveTestRoutine(db) };
    await renderWithProviders(<RoutineEditorLayout />, { db });

    expect(screen.getByText('editing: Ficha A')).toBeOnTheScreen();
  });

  it('starts a new routine for the route "new"', async () => {
    mockParams = { id: 'new' };
    await renderWithProviders(<RoutineEditorLayout />);

    expect(screen.getByText('editing: new routine')).toBeOnTheScreen();
  });

  it('hides the headers and paints the background', async () => {
    mockParams = { id: 'new' };
    await renderWithProviders(<RoutineEditorLayout />);

    expect(mockStack).toHaveBeenCalledWith(
      expect.objectContaining({
        screenOptions: { headerShown: false, contentStyle: { backgroundColor: colors.background } },
      }),
    );
  });
});
