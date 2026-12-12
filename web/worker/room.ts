/** How long a room lives from its creation. */
export const ROOM_LIFETIME_MS = 10 * 60 * 1000;

/** The most a room keeps in each part (an offer or an answer with every ICE candidate). */
export const MAX_PART_BYTES = 16 * 1024;

/**
 * The parts of a room. The site writes its offer and reads the answer, with the room key it got
 * when it opened the room; the phone, which only knows the room id from the QR, reads the offer
 * and writes its answer.
 */
export type Part = 'offer' | 'answer';

/** A room id or a room key: 128 random bits, in hex. */
export const ROOM_TOKEN = /^[0-9a-f]{32}$/;

/** What a room needs from the storage of its Durable Object. */
export type RoomStorage = {
  get(key: string): Promise<string | number | undefined>;
  put(key: string, value: string | number): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(at: number): Promise<void>;
};

const CREATED = 'createdAt';
const KEY = 'key';

const empty = (status: number) => new Response(null, { status });
const text = (body: string, status: number) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

async function isOpen(storage: RoomStorage, now: number): Promise<boolean> {
  const created = await storage.get(CREATED);
  return typeof created === 'number' && now - created < ROOM_LIFETIME_MS;
}

/** Compares two strings in a time that does not depend on where they differ. */
export function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hasKey(storage: RoomStorage, key: string | null): Promise<boolean> {
  const stored = await storage.get(KEY);
  return typeof stored === 'string' && key !== null && sameToken(stored, key);
}

/**
 * Whether a body is a WebRTC session description of that part, as the site and the app send it:
 * `{"type": "offer" | "answer", "sdp": "v=0…"}` and nothing else.
 */
export function isDescription(part: Part, body: string): boolean {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return false;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  const { type, sdp } = value as { type?: unknown; sdp?: unknown };
  return keys.length === 2 && type === part && typeof sdp === 'string' && sdp.startsWith('v=0');
}

/** Opens a new room with its key: it lives `ROOM_LIFETIME_MS`, then the alarm wipes it. */
export async function openRoom(storage: RoomStorage, key: string, now: number): Promise<Response> {
  if (!ROOM_TOKEN.test(key)) return empty(400);
  if ((await storage.get(CREATED)) !== undefined) return empty(409);
  await storage.put(KEY, key);
  await storage.put(CREATED, now);
  await storage.setAlarm(now + ROOM_LIFETIME_MS);
  return empty(201);
}

/**
 * Writes a part of the room, once: the offer with the room key, the answer after the offer.
 * Unknown or expired room: 404; wrong key: 403; not a session description: 400; too large: 413;
 * already written, or the answer before the offer: 409.
 */
export async function writePart(
  storage: RoomStorage,
  part: Part,
  body: string,
  key: string | null,
  now: number,
): Promise<Response> {
  if (!(await isOpen(storage, now))) return empty(404);
  if (part === 'offer' && !(await hasKey(storage, key))) return empty(403);
  if (new TextEncoder().encode(body).length > MAX_PART_BYTES) return empty(413);
  if (!isDescription(part, body)) return empty(400);
  if ((await storage.get(part)) !== undefined) return empty(409);
  if (part === 'answer' && (await storage.get('offer')) === undefined) return empty(409);
  await storage.put(part, body);
  return empty(204);
}

/**
 * Reads a part of the room: 200 with it, 204 while it is not written yet, 404 without room. The
 * answer is read with the room key, and only once: the room is wiped as it is given.
 */
export async function readPart(
  storage: RoomStorage,
  part: Part,
  key: string | null,
  now: number,
): Promise<Response> {
  if (!(await isOpen(storage, now))) return empty(404);
  if (part === 'answer' && !(await hasKey(storage, key))) return empty(403);
  const value = await storage.get(part);
  if (typeof value !== 'string') return empty(204);
  if (part === 'answer') await storage.deleteAll();
  return text(value, 200);
}
