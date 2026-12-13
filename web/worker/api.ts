import { MAX_PART_BYTES, ROOM_TOKEN, type Part } from './room';

/** How the API reaches a room: by its id, a request in, a response out. */
export type Rooms = (id: string, request: Request) => Promise<Response>;

/** Kinds of request with a limit per address. */
export type LimitKind = 'open' | 'part';

export type ApiDeps = {
  rooms: Rooms;
  /** A new random token (room id or room key). */
  newToken: () => string;
  /** Whether the address may make one more request of that kind now. */
  allow: (kind: LimitKind, address: string) => Promise<boolean>;
};

/** The header with the room key. A custom header also keeps other sites' pages out (CORS). */
export const KEY_HEADER = 'X-Room-Key';

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** 128 random bits, in hex. */
export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Whether a request may come from where it comes from. The site calls from its own origin and
 * the app is not a browser (it sends no Origin): a page of any other site is refused, so nobody
 * can use these rooms from their own pages through a visitor's browser.
 */
export function fromAllowedPlace(request: Request): boolean {
  const own = new URL(request.url).origin;
  const origin = request.headers.get('Origin');
  if (origin !== null && origin !== own) return false;
  const site = request.headers.get('Sec-Fetch-Site');
  return site === null || site === 'same-origin' || site === 'none';
}

/** The body as text, or null past `max` bytes (read no further than that). */
export async function readCapped(request: Request, max: number): Promise<string | null> {
  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > max) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(all);
}

async function route(request: Request, deps: ApiDeps): Promise<Response> {
  const { pathname } = new URL(request.url);
  const { method } = request;
  if (pathname === '/api/health') {
    return method === 'GET' ? json({ ok: true }) : json({ error: 'method not allowed' }, 405);
  }
  if (!fromAllowedPlace(request)) return json({ error: 'forbidden' }, 403);
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';

  if (pathname === '/api/room') {
    if (method !== 'POST') return json({ error: 'method not allowed' }, 405);
    if (!(await deps.allow('open', address))) return json({ error: 'too many requests' }, 429);
    const id = deps.newToken();
    const key = deps.newToken();
    const opened = await deps.rooms(
      id,
      new Request('https://room/open', { method: 'POST', headers: { [KEY_HEADER]: key } }),
    );
    if (opened.status !== 201) return json({ error: 'try again' }, 503);
    return json({ id, key }, 201);
  }

  const match = /^\/api\/room\/([^/]+)\/(offer|answer)$/.exec(pathname);
  if (match) {
    const [, id = '', part = 'offer'] = match;
    if (!ROOM_TOKEN.test(id)) return json({ error: 'bad room' }, 400);
    if (method !== 'GET' && method !== 'PUT') return json({ error: 'method not allowed' }, 405);
    if (!(await deps.allow('part', address))) return json({ error: 'too many requests' }, 429);
    const headers: Record<string, string> = {};
    const key = request.headers.get(KEY_HEADER);
    if (key !== null) headers[KEY_HEADER] = key;
    let body: string | null = null;
    if (method === 'PUT') {
      body = await readCapped(request, MAX_PART_BYTES);
      if (body === null) return json({ error: 'too large' }, 413);
    }
    return deps.rooms(id, new Request(`https://room/${part as Part}`, { method, headers, body }));
  }

  return json({ error: 'not found' }, 404);
}

/**
 * Runs only for /api/* (wrangler.jsonc `run_worker_first`); every other path is a file of the
 * site. Nothing here is logged: an offer or an answer holds the network addresses of a device.
 * No CORS: the site calls it from its own origin and the app is not a browser.
 */
export async function handleApi(request: Request, deps: ApiDeps): Promise<Response> {
  const response = await route(request, deps);
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  headers.set('Referrer-Policy', 'no-referrer');
  return new Response(response.body, { status: response.status, headers });
}
