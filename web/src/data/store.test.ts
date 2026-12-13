import 'fake-indexeddb/auto';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { phoneCopy, sqlJs } from '../../test/appDatabase';
import { openCopy, type OpenedCopy } from './openCopy';
import { Store } from './store';

function opened(identity: string): OpenedCopy {
  const copy = openCopy(sqlJs, phoneCopy(identity));
  if (!copy.ok) throw new Error(copy.detail);
  return copy;
}

const S23 = { identity: 'id-s23', phoneName: 'Galaxy S23' };
const REDMI = { identity: 'id-redmi', phoneName: 'Redmi Note 15 Pro' };

let store: Store;
let n = 0;

beforeEach(() => {
  n += 1;
  store = new Store(`fit-track-test-${n}`);
});

afterEach(async () => {
  await store.delete();
});

describe('Store', () => {
  it('saves a copy under its identity and puts its user on the screen', async () => {
    const copy = opened('id-s23');
    const user = await store.saveCopy(copy, S23, 1000);

    expect(user).toEqual({ id: 'id-s23', name: 'Galaxy S23', receivedAt: 1000 });
    expect(await store.currentUser()).toEqual(user);
    expect((await store.getUser('id-s23'))?.bytes).toEqual(copy.bytes);
  });

  it('refuses a copy from another phone than the one that connected', async () => {
    await expect(store.saveCopy(opened('id-redmi'), S23, 1000)).rejects.toThrow();
    expect(await store.listUsers()).toEqual([]);
  });

  it("replaces a user's copy and keeps the name it has here", async () => {
    await store.saveCopy(opened('id-s23'), S23, 1000);
    await store.renameUser('id-s23', 'Meu S23');
    const newer = opened('id-s23');
    await store.saveCopy(newer, S23, 2000);

    expect(await store.listUsers()).toEqual([{ id: 'id-s23', name: 'Meu S23', receivedAt: 2000 }]);
    expect((await store.getUser('id-s23'))?.bytes).toEqual(newer.bytes);
  });

  it('keeps another phone apart without touching the first', async () => {
    const first = opened('id-s23');
    await store.saveCopy(first, S23, 1000);
    await store.saveCopy(opened('id-redmi'), REDMI, 2000);

    expect(await store.listUsers()).toEqual([
      { id: 'id-s23', name: 'Galaxy S23', receivedAt: 1000 },
      { id: 'id-redmi', name: 'Redmi Note 15 Pro', receivedAt: 2000 },
    ]);
    expect((await store.getUser('id-s23'))?.bytes).toEqual(first.bytes);
    expect((await store.currentUser())?.id).toBe('id-redmi');
  });

  it('numbers a second phone with the same name', async () => {
    await store.saveCopy(opened('id-s23'), S23, 1000);
    const other = await store.saveCopy(
      opened('id-s23-b'),
      { identity: 'id-s23-b', phoneName: 'Galaxy S23' },
      2000,
    );
    expect(other.name).toBe('Galaxy S23 (2)');
  });

  it('chooses the user on the screen', async () => {
    await store.saveCopy(opened('id-s23'), S23, 1000);
    await store.saveCopy(opened('id-redmi'), REDMI, 2000);
    await store.chooseUser('id-s23');
    expect((await store.currentUser())?.id).toBe('id-s23');
    await expect(store.chooseUser('nobody')).rejects.toThrow();
  });

  it('renames only on this computer, keeps the copy, and refuses an empty name', async () => {
    const copy = opened('id-s23');
    await store.saveCopy(copy, S23, 1000);
    await store.renameUser('id-s23', '  Galaxy S23 da Ana ');
    expect((await store.currentUser())?.name).toBe('Galaxy S23 da Ana');
    expect((await store.getUser('id-s23'))?.bytes).toEqual(copy.bytes);
    await expect(store.renameUser('id-s23', '   ')).rejects.toThrow();
    await expect(store.renameUser('nobody', 'x')).rejects.toThrow();
  });

  it('wipes one user and leaves the others', async () => {
    await store.saveCopy(opened('id-s23'), S23, 1000);
    await store.saveCopy(opened('id-redmi'), REDMI, 2000);
    await store.removeUser('id-redmi');

    expect((await store.listUsers()).map((user) => user.id)).toEqual(['id-s23']);
    expect((await store.currentUser())?.id).toBe('id-s23');
    await store.removeUser('id-s23');
    expect(await store.currentUser()).toBeUndefined();
  });
});
