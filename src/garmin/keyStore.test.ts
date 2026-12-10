import { clearSecureStore } from '@/testing/secureStore';

import { deleteKey, maskKey, readKey, saveKey } from './keyStore';

beforeEach(clearSecureStore);

describe('the Garmin key in the keystore', () => {
  it('masks all but the last four characters', () => {
    expect(maskKey('abcdefghijklmnopqrstuvwxyz0123456789a3f9')).toBe(`${'•'.repeat(30)}a3f9`);
  });

  it('masks a short key whole and keeps the bullets to at most 30', () => {
    expect(maskKey('abc')).toBe('•••');
    expect(maskKey('x'.repeat(80) + 'wxyz')).toBe(`${'•'.repeat(30)}wxyz`);
  });

  it('saves the key trimmed of spaces and line breaks, and reads it back', async () => {
    expect(await saveKey('  \n abc123 def\n')).toBe(true);
    expect(await readKey()).toBe('abc123def');
  });

  it('does not save an empty key', async () => {
    expect(await saveKey(' \n ')).toBe(false);
    expect(await readKey()).toBeNull();
  });

  it('deletes the key', async () => {
    await saveKey('abc123');
    await deleteKey();
    expect(await readKey()).toBeNull();
  });
});
