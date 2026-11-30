import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { RoutineEditorProvider, useRoutineEditorContext } from './RoutineEditorContext';

function NameField({ label }: { label: string }) {
  const editor = useRoutineEditorContext();
  return (
    <>
      <Text>{`${label}: ${editor.draft.name}`}</Text>
      <Pressable accessibilityRole="button" onPress={() => editor.setName(`${label} edited`)}>
        <Text>{`edit ${label}`}</Text>
      </Pressable>
    </>
  );
}

describe('RoutineEditorProvider', () => {
  it('shares one draft between every screen below it', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderWithProviders(
      <RoutineEditorProvider id={id}>
        <NameField label="editor" />
        <NameField label="sets" />
      </RoutineEditorProvider>,
      { db },
    );
    expect(screen.getByText('editor: Ficha A')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'edit editor' }));

    expect(screen.getByText('sets: editor edited')).toBeOnTheScreen();
  });

  it('starts a new routine for the id "new"', async () => {
    await renderWithProviders(
      <RoutineEditorProvider id="new">
        <NameField label="editor" />
      </RoutineEditorProvider>,
    );
    expect(screen.getByText('editor:')).toBeOnTheScreen();
  });
});

describe('useRoutineEditorContext', () => {
  it('says so when used outside the provider', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<NameField label="x" />)).rejects.toThrow(
      'useRoutineEditorContext must be used inside a RoutineEditorProvider',
    );
    consoleError.mockRestore();
  });
});
