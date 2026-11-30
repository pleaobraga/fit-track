import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { DbProvider, useDb } from './DbProvider';
import { settings } from './schema';
import { createTestDb } from './testing/createTestDb';

function RowCount() {
  const db = useDb();
  return <Text>{`rows: ${db.select().from(settings).all().length}`}</Text>;
}

describe('DbProvider', () => {
  it('gives descendants the database', async () => {
    await render(
      <DbProvider db={createTestDb()}>
        <RowCount />
      </DbProvider>,
    );
    expect(screen.getByText('rows: 0')).toBeTruthy();
  });

  it('throws a clear error outside the provider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<RowCount />)).rejects.toThrow('useDb must be used inside a DbProvider');
    spy.mockRestore();
  });
});
