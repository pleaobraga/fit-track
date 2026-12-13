import { DurableObject } from 'cloudflare:workers';

import { KEY_HEADER, handleApi, randomToken } from './api';
import { openRoom, readPart, writePart, type Part, type RoomStorage } from './room';

export type Env = {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace<Room>;
  /** Rooms opened per address (wrangler.jsonc `ratelimits`). */
  OPEN_LIMIT: RateLimit;
  /** Reads and writes of rooms per address. */
  PART_LIMIT: RateLimit;
};

/**
 * One meeting room: the site's offer and the phone's answer, for ten minutes at most. Nothing of
 * the workouts passes here; the data goes straight from the phone to the computer.
 */
export class Room extends DurableObject<Env> {
  private storage(): RoomStorage {
    const { storage } = this.ctx;
    return {
      get: (key) => storage.get<string | number>(key),
      put: (key, value) => storage.put(key, value),
      deleteAll: () => storage.deleteAll(),
      setAlarm: (at) => storage.setAlarm(at),
    };
  }

  override async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const now = Date.now();
    const key = request.headers.get(KEY_HEADER);
    if (pathname === '/open') return openRoom(this.storage(), key ?? '', now);
    const part = pathname.slice(1) as Part;
    if (request.method === 'PUT') {
      return writePart(this.storage(), part, await request.text(), key, now);
    }
    return readPart(this.storage(), part, key, now);
  }

  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

export default {
  fetch(request, env) {
    const limits = { open: env.OPEN_LIMIT, part: env.PART_LIMIT };
    return handleApi(request, {
      newToken: randomToken,
      allow: async (kind, address) => (await limits[kind].limit({ key: address })).success,
      rooms: (id, inner) => env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(inner),
    });
  },
} satisfies ExportedHandler<Env>;
