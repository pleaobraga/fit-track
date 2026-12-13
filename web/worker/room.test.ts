import { describe, expect, it } from 'vitest';

import {
  MAX_PART_BYTES,
  ROOM_LIFETIME_MS,
  isDescription,
  openRoom,
  readPart,
  sameToken,
  writePart,
  type RoomStorage,
} from './room';

function fakeStorage(): RoomStorage & { data: Map<string, string | number>; alarm?: number } {
  const data = new Map<string, string | number>();
  const storage = {
    data,
    alarm: undefined as number | undefined,
    get: async (key: string) => data.get(key),
    put: async (key: string, value: string | number) => void data.set(key, value),
    deleteAll: async () => data.clear(),
    setAlarm: async (at: number) => {
      storage.alarm = at;
    },
  };
  return storage;
}

const T0 = 1_000_000;
const KEY = 'b'.repeat(32);
const OFFER = JSON.stringify({ type: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' });
const ANSWER = JSON.stringify({ type: 'answer', sdp: 'v=0\r\no=- 3 4 IN IP4 127.0.0.1\r\n' });

async function openWithOffer() {
  const storage = fakeStorage();
  await openRoom(storage, KEY, T0);
  await writePart(storage, 'offer', OFFER, KEY, T0);
  return storage;
}

describe('a room', () => {
  it('opens once with its key, and an alarm at the end of its life', async () => {
    const storage = fakeStorage();
    expect((await openRoom(storage, KEY, T0)).status).toBe(201);
    expect(storage.alarm).toBe(T0 + ROOM_LIFETIME_MS);
    expect((await openRoom(storage, KEY, T0 + 1)).status).toBe(409);
    expect((await openRoom(fakeStorage(), 'short', T0)).status).toBe(400);
  });

  it('passes the offer to the phone and the answer to the site, then is gone', async () => {
    const storage = fakeStorage();
    await openRoom(storage, KEY, T0);

    expect((await readPart(storage, 'offer', null, T0)).status).toBe(204);
    expect((await writePart(storage, 'offer', OFFER, KEY, T0)).status).toBe(204);
    const offer = await readPart(storage, 'offer', null, T0 + 10);
    expect(offer.status).toBe(200);
    expect(await offer.text()).toBe(OFFER);

    expect((await readPart(storage, 'answer', KEY, T0 + 15)).status).toBe(204);
    expect((await writePart(storage, 'answer', ANSWER, null, T0 + 20)).status).toBe(204);
    const answer = await readPart(storage, 'answer', KEY, T0 + 30);
    expect(await answer.text()).toBe(ANSWER);

    expect(storage.data.size).toBe(0);
    expect((await readPart(storage, 'answer', KEY, T0 + 40)).status).toBe(404);
    expect((await writePart(storage, 'answer', ANSWER, null, T0 + 40)).status).toBe(404);
  });

  it('takes the offer only with the room key', async () => {
    const storage = fakeStorage();
    await openRoom(storage, KEY, T0);
    expect((await writePart(storage, 'offer', OFFER, null, T0)).status).toBe(403);
    expect((await writePart(storage, 'offer', OFFER, 'c'.repeat(32), T0)).status).toBe(403);
    expect(storage.data.has('offer')).toBe(false);
  });

  it('gives the answer only with the room key', async () => {
    const storage = await openWithOffer();
    await writePart(storage, 'answer', ANSWER, null, T0);
    expect((await readPart(storage, 'answer', null, T0)).status).toBe(403);
    expect((await readPart(storage, 'answer', 'c'.repeat(32), T0)).status).toBe(403);
    expect(storage.data.get('answer')).toBe(ANSWER);
  });

  it('writes each part once, and the answer only after the offer', async () => {
    const storage = fakeStorage();
    await openRoom(storage, KEY, T0);
    expect((await writePart(storage, 'answer', ANSWER, null, T0)).status).toBe(409);
    await writePart(storage, 'offer', OFFER, KEY, T0);
    expect((await writePart(storage, 'offer', OFFER, KEY, T0)).status).toBe(409);
    await writePart(storage, 'answer', ANSWER, null, T0);
    const other = JSON.stringify({ type: 'answer', sdp: 'v=0\r\nother' });
    expect((await writePart(storage, 'answer', other, null, T0)).status).toBe(409);
    expect(storage.data.get('answer')).toBe(ANSWER);
  });

  it('takes only session descriptions of that part, within the limit', async () => {
    const storage = await openWithOffer();
    for (const body of [
      '',
      'v=0',
      OFFER,
      JSON.stringify({ type: 'answer', sdp: 'hello' }),
      JSON.stringify({ type: 'answer', sdp: 'v=0', extra: 1 }),
      JSON.stringify(['answer', 'v=0']),
    ]) {
      expect((await writePart(storage, 'answer', body, null, T0)).status).toBe(400);
    }
    const big = JSON.stringify({ type: 'answer', sdp: `v=0${'x'.repeat(MAX_PART_BYTES)}` });
    expect((await writePart(storage, 'answer', big, null, T0)).status).toBe(413);
    expect(storage.data.has('answer')).toBe(false);
  });

  it('is gone once its life is over', async () => {
    const storage = await openWithOffer();
    const end = T0 + ROOM_LIFETIME_MS;
    expect((await readPart(storage, 'offer', null, end)).status).toBe(404);
    expect((await writePart(storage, 'answer', ANSWER, null, end)).status).toBe(404);
  });

  it('does not exist before it is opened', async () => {
    const storage = fakeStorage();
    expect((await readPart(storage, 'offer', null, T0)).status).toBe(404);
    expect((await writePart(storage, 'offer', OFFER, KEY, T0)).status).toBe(404);
    expect(storage.data.size).toBe(0);
  });
});

describe('isDescription', () => {
  it('knows a session description of each part', () => {
    expect(isDescription('offer', OFFER)).toBe(true);
    expect(isDescription('answer', ANSWER)).toBe(true);
    expect(isDescription('answer', OFFER)).toBe(false);
    expect(isDescription('offer', 'null')).toBe(false);
  });
});

describe('sameToken', () => {
  it('compares whole tokens', () => {
    expect(sameToken(KEY, 'b'.repeat(32))).toBe(true);
    expect(sameToken(KEY, `${'b'.repeat(31)}c`)).toBe(false);
    expect(sameToken(KEY, 'b')).toBe(false);
  });
});
