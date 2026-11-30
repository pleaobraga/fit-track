import { fireEvent, screen } from '@testing-library/react-native';

import { useDb } from '@/db/DbProvider';
import { settings } from '@/db/schema';
import { createTestDb } from '@/db/testing/createTestDb';
import { listErrors } from '@/errors/errorLog';
import { reportError } from '@/errors/reportError';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/useToast';

import { renderWithProviders } from './renderWithProviders';

function Probe() {
  const db = useDb();
  const toast = useToast();
  return (
    <>
      <Button
        label="avisar"
        variant="tonal"
        onPress={() =>
          toast.show({ message: `linhas: ${db.select().from(settings).all().length}` })
        }
      />
      <Button
        label="falhar"
        variant="tonal"
        onPress={() => reportError(new Error('falhou'), { screen: 'Probe', action: 'falhar' })}
      />
    </>
  );
}

describe('renderWithProviders', () => {
  it('provides the database and the toasts, and returns the database', async () => {
    const { db } = await renderWithProviders(<Probe />);
    await fireEvent.press(screen.getByText('avisar'));
    expect(screen.getByText('linhas: 0')).toBeOnTheScreen();
    expect(db.select().from(settings).all()).toEqual([]);
  });

  it('uses the database it is given', async () => {
    const own = createTestDb();
    const { db } = await renderWithProviders(<Probe />, { db: own });
    expect(db).toBe(own);
  });

  it('sends reportError to the log and the error toast', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { db } = await renderWithProviders(<Probe />);
    await fireEvent.press(screen.getByText('falhar'));
    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)).toHaveLength(1);
    consoleError.mockRestore();
  });
});
