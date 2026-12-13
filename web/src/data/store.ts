import { Dexie, type EntityTable } from 'dexie';

import type { OpenedCopy } from './openCopy';
import { suggestName } from './names';

/** A phone whose data this computer keeps. */
export type StoredUser = {
  /** The identity of the phone's data. */
  id: string;
  /** The name on this computer: the phone's name at first, then whatever the user renames it to. */
  name: string;
  /** The copy of the phone's database, as it came. */
  bytes: Uint8Array;
  /** When the copy arrived, in milliseconds. */
  receivedAt: number;
};

/** A user without the bytes of its copy, for lists. */
export type UserSummary = Omit<StoredUser, 'bytes'>;

type Setting = { key: string; value: string };

const CURRENT = 'currentUser';

/** The copies kept on this computer: one row per phone, and which one is on the screen. */
export class Store extends Dexie {
  users!: EntityTable<StoredUser, 'id'>;
  settings!: EntityTable<Setting, 'key'>;

  constructor(name = 'fit-track') {
    super(name);
    this.version(1).stores({ users: 'id', settings: 'key' });
  }

  /** Every user, oldest first, without the bytes. */
  async listUsers(): Promise<UserSummary[]> {
    const users = await this.users.toArray();
    return users
      .sort((a, b) => a.receivedAt - b.receivedAt)
      .map(({ id, name, receivedAt }) => ({ id, name, receivedAt }));
  }

  getUser(id: string): Promise<StoredUser | undefined> {
    return this.users.get(id);
  }

  /** The user on the screen: the chosen one, or the first if the chosen one is gone. */
  async currentUser(): Promise<UserSummary | undefined> {
    const users = await this.listUsers();
    const chosen = (await this.settings.get(CURRENT))?.value;
    return users.find((user) => user.id === chosen) ?? users[0];
  }

  async chooseUser(id: string): Promise<void> {
    if (!(await this.users.get(id))) throw new Error(`No such user: ${id}`);
    await this.settings.put({ key: CURRENT, value: id });
  }

  /**
   * Keeps a checked copy under its own identity and puts its user on the screen. The copy must
   * be the phone's that was expected (`identity`, from the link): a copy is never kept under
   * another phone's identity. A user already kept keeps the name it has here; a new one gets
   * `suggestName`. The old copy of that user stays until the new one is written, in one
   * transaction; the other users are not touched.
   */
  async saveCopy(
    copy: OpenedCopy,
    expected: { identity: string; phoneName: string },
    receivedAt: number,
  ): Promise<UserSummary> {
    if (copy.identity !== expected.identity) {
      throw new Error('The copy is not from the phone that connected');
    }
    return this.transaction('rw', this.users, this.settings, async () => {
      const existing = await this.users.get(copy.identity);
      const name =
        existing?.name ??
        suggestName(
          expected.phoneName,
          (await this.users.toArray()).map((user) => user.name),
        );
      await this.users.put({ id: copy.identity, name, bytes: copy.bytes, receivedAt });
      await this.settings.put({ key: CURRENT, value: copy.identity });
      return { id: copy.identity, name, receivedAt };
    });
  }

  /** Renames a user on this computer only. */
  async renameUser(id: string, name: string): Promise<void> {
    const trimmed = name.trim();
    if (trimmed === '') throw new Error('A name cannot be empty');
    // The row is written again whole: `update` deep-clones it with Dexie's own copy, which turns
    // the bytes into a plain object where the typed arrays come from another realm (jsdom).
    await this.transaction('rw', this.users, async () => {
      const row = await this.users.get(id);
      if (!row) throw new Error(`No such user: ${id}`);
      await this.users.put({ ...row, name: trimmed });
    });
  }

  /** Wipes one user's copy from this computer. The others stay. */
  async removeUser(id: string): Promise<void> {
    await this.transaction('rw', this.users, this.settings, async () => {
      await this.users.delete(id);
      if ((await this.settings.get(CURRENT))?.value === id) await this.settings.delete(CURRENT);
    });
  }
}
