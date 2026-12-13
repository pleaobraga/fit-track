import { describe, expect, it, vi } from 'vitest';

import {
  KEY_HEADER,
  fromAllowedPlace,
  handleApi,
  randomToken,
  readCapped,
  type ApiDeps,
} from './api';
import { MAX_PART_BYTES } from './room';

const ORIGIN = 'https://fit-track.example';
const ID = 'a'.repeat(32);
const KEY = 'b'.repeat(32);
const at = (path: string, init?: RequestInit) => new Request(`${ORIGIN}${path}`, init);

function deps(
  answer: (id: string, request: Request) => Response = () => new Response(null, { status: 201 }),
  allowed = true,
) {
  const tokens = [ID, KEY];
  return {
    rooms: vi.fn<ApiDeps['rooms']>(async (id, request) => answer(id, request)),
    newToken: () => tokens.shift() ?? 'x',
    allow: vi.fn<ApiDeps['allow']>(async () => allowed),
  };
}

describe('handleApi', () => {
  it('answers the health check, never cached, locked down', async () => {
    const response = await handleApi(at('/api/health'), deps());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('opens a room on POST and gives its id and key', async () => {
    const d = deps();
    const response = await handleApi(at('/api/room', { method: 'POST' }), d);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: ID, key: KEY });
    const [id, inner] = d.rooms.mock.calls[0]!;
    expect(id).toBe(ID);
    expect(new URL(inner.url).pathname).toBe('/open');
    expect(inner.headers.get(KEY_HEADER)).toBe(KEY);
  });

  it('asks to try again when the room could not be opened', async () => {
    const response = await handleApi(
      at('/api/room', { method: 'POST' }),
      deps(() => new Response(null, { status: 409 })),
    );
    expect(response.status).toBe(503);
  });

  it('limits rooms and parts per address', async () => {
    const d = deps(undefined, false);
    const headers = { 'CF-Connecting-IP': '203.0.113.7' };
    expect((await handleApi(at('/api/room', { method: 'POST', headers }), d)).status).toBe(429);
    expect((await handleApi(at(`/api/room/${ID}/offer`, { headers }), d)).status).toBe(429);
    expect(d.allow.mock.calls).toEqual([
      ['open', '203.0.113.7'],
      ['part', '203.0.113.7'],
    ]);
    expect(d.rooms).not.toHaveBeenCalled();
  });

  it("refuses requests from other sites' pages", async () => {
    const d = deps();
    const foreign = { Origin: 'https://evil.example' };
    expect((await handleApi(at('/api/room', { method: 'POST', headers: foreign }), d)).status).toBe(
      403,
    );
    const crossSite = { 'Sec-Fetch-Site': 'cross-site' };
    expect((await handleApi(at(`/api/room/${ID}/offer`, { headers: crossSite }), d)).status).toBe(
      403,
    );
    expect(d.rooms).not.toHaveBeenCalled();
  });

  it('passes a part to the room with its body and key', async () => {
    const d = deps(() => new Response(null, { status: 204 }));
    const response = await handleApi(
      at(`/api/room/${ID}/offer`, {
        method: 'PUT',
        body: '{"x":1}',
        headers: { [KEY_HEADER]: KEY },
      }),
      d,
    );
    expect(response.status).toBe(204);
    const inner = d.rooms.mock.calls[0]![1];
    expect(new URL(inner.url).pathname).toBe('/offer');
    expect(inner.method).toBe('PUT');
    expect(inner.headers.get(KEY_HEADER)).toBe(KEY);
    expect(await inner.text()).toBe('{"x":1}');
  });

  it('refuses a body past the limit without reaching the room', async () => {
    const d = deps();
    const big = 'x'.repeat(MAX_PART_BYTES + 1);
    const response = await handleApi(at(`/api/room/${ID}/answer`, { method: 'PUT', body: big }), d);
    expect(response.status).toBe(413);
    expect(d.rooms).not.toHaveBeenCalled();
  });

  it('refuses a bad room id without reaching any room', async () => {
    const d = deps();
    for (const id of ['short', 'A'.repeat(32), `${'a'.repeat(31)}g`, `${ID}0`]) {
      expect((await handleApi(at(`/api/room/${id}/offer`), d)).status).toBe(400);
    }
    expect(d.rooms).not.toHaveBeenCalled();
  });

  it('refuses other methods', async () => {
    const d = deps();
    expect((await handleApi(at('/api/room'), d)).status).toBe(405);
    expect((await handleApi(at('/api/health', { method: 'POST' }), d)).status).toBe(405);
    for (const method of ['DELETE', 'POST', 'OPTIONS']) {
      expect((await handleApi(at(`/api/room/${ID}/offer`, { method }), d)).status).toBe(405);
    }
    expect(d.rooms).not.toHaveBeenCalled();
  });

  it('answers 404 elsewhere', async () => {
    expect((await handleApi(at('/api/other'), deps())).status).toBe(404);
  });
});

describe('fromAllowedPlace', () => {
  it('lets in the site itself and the app, which sends no Origin', () => {
    expect(fromAllowedPlace(at('/api/room'))).toBe(true);
    expect(fromAllowedPlace(at('/api/room', { headers: { Origin: ORIGIN } }))).toBe(true);
    expect(
      fromAllowedPlace(at('/api/room', { headers: { 'Sec-Fetch-Site': 'same-origin' } })),
    ).toBe(true);
  });

  it('keeps out other origins, even same-site ones', () => {
    expect(fromAllowedPlace(at('/api/room', { headers: { Origin: 'null' } }))).toBe(false);
    expect(fromAllowedPlace(at('/api/room', { headers: { 'Sec-Fetch-Site': 'same-site' } }))).toBe(
      false,
    );
  });
});

describe('readCapped', () => {
  it('reads a body up to the limit and stops past it', async () => {
    expect(await readCapped(at('/', { method: 'PUT', body: 'abc' }), 3)).toBe('abc');
    expect(await readCapped(at('/', { method: 'PUT', body: 'abcd' }), 3)).toBeNull();
    expect(
      await readCapped(
        at('/', { method: 'PUT', body: 'a', headers: { 'Content-Length': '99' } }),
        3,
      ),
    ).toBeNull();
    expect(await readCapped(at('/'), 3)).toBe('');
  });
});

describe('randomToken', () => {
  it('gives 128 random bits in hex', () => {
    const tokens = new Set(Array.from({ length: 50 }, randomToken));
    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(token).toMatch(/^[0-9a-f]{32}$/);
  });
});
