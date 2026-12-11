import { createGarminClient, GARMIN_BASE, pathForLog, REQUEST_GAP_MS } from './client';

const KEY = 'invented-key-0123456789abcdef';
const ACCESS = 'header.payload.signature';

type Call = { url: string; method: string; headers: Record<string, string> };

/** A fake fetch: the token request answers the access, the others answer `next`. */
function fakeServer(
  answers: Record<string, () => { status: number; body?: string; bytes?: number[] }>,
) {
  const calls: Call[] = [];
  const fetch = jest.fn(
    async (url: string, init: { method: string; headers: Record<string, string> }) => {
      calls.push({ url, method: init.method, headers: init.headers });
      const path = url.slice(GARMIN_BASE.length).split('?')[0] ?? '';
      const answer = path.endsWith('/token')
        ? { status: 200, body: ACCESS }
        : (answers[path]?.() ?? { status: 404 });
      if ('throws' in answer) throw new Error('network');
      return {
        status: answer.status,
        text: async () => answer.body ?? '',
        arrayBuffer: async () => new Uint8Array(answer.bytes ?? []).buffer,
      };
    },
  );
  return { fetch, calls };
}

function clock() {
  let time = 1_000_000;
  const waits: number[] = [];
  return {
    now: () => time,
    wait: async (ms: number) => {
      waits.push(ms);
      time += ms;
    },
    advance: (ms: number) => {
      time += ms;
    },
    waits,
  };
}

async function session(answers: Parameters<typeof fakeServer>[0] = {}, onUnexpected = jest.fn()) {
  const server = fakeServer(answers);
  const time = clock();
  const client = createGarminClient({
    fetch: server.fetch,
    now: time.now,
    wait: time.wait,
    onUnexpected,
  });
  const opened = await client.openSession(KEY);
  if (!opened.ok) throw new Error('should open');
  return { ...server, time, session: opened.value, onUnexpected };
}

describe('the Garmin client', () => {
  it('sends the key only in the header of the token request, and the access on every GET', async () => {
    const { calls, session: s } = await session({ '/a': () => ({ status: 200, body: '{"x":1}' }) });
    expect(await s.getJson('/a', { start: 0, limit: 20 })).toEqual({ ok: true, value: { x: 1 } });

    expect(calls[0]).toEqual({
      url: `${GARMIN_BASE}/personalapitoken-service/personal-api/personal-api-key/token`,
      method: 'POST',
      headers: { Accept: '*/*', Authorization: `ApiKey ${KEY}` },
    });
    expect(calls[1]).toEqual({
      url: `${GARMIN_BASE}/a?start=0&limit=20`,
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${ACCESS}` },
    });
    expect(JSON.stringify(calls.slice(1))).not.toContain(KEY);
  });

  it.each([
    [401, 'refused'],
    [403, 'refused'],
    [429, 'limited'],
    [500, 'unexpected'],
    [404, 'unexpected'],
  ])('maps the answer %i to %s', async (status, reason) => {
    const { session: s } = await session({ '/a': () => ({ status }) });
    expect(await s.getJson('/a')).toEqual({ ok: false, reason });
  });

  it('maps a network error to offline', async () => {
    const { session: s } = await session({ '/a': () => ({ throws: true }) as never });
    expect(await s.getJson('/a')).toEqual({ ok: false, reason: 'offline' });
  });

  it('maps a refused key to refused, and does not open a session', async () => {
    const client = createGarminClient({
      fetch: async () => ({
        status: 401,
        text: async () => '',
        arrayBuffer: async () => new ArrayBuffer(0),
      }),
      wait: async () => undefined,
    });
    expect(await client.openSession(KEY)).toEqual({ ok: false, reason: 'refused' });
  });

  it('reads 204 and an empty body as nothing', async () => {
    const { session: s } = await session({
      '/a': () => ({ status: 204 }),
      '/b': () => ({ status: 200, body: '  ' }),
      '/c': () => ({ status: 200, bytes: [] }),
    });
    expect(await s.getJson('/a')).toEqual({ ok: true, value: null });
    expect(await s.getJson('/b')).toEqual({ ok: true, value: null });
    expect(await s.getBytes('/c')).toEqual({ ok: true, value: null });
  });

  it('downloads bytes, accepting any type (a file asked as JSON answers 406)', async () => {
    const { calls, session: s } = await session({
      '/f': () => ({ status: 200, bytes: [80, 75, 3, 4] }),
    });
    expect(await s.getBytes('/f')).toEqual({ ok: true, value: new Uint8Array([80, 75, 3, 4]) });
    expect(calls[1]?.headers).toEqual({ Accept: '*/*', Authorization: `Bearer ${ACCESS}` });
  });

  it('keeps two requests a second apart', async () => {
    const { session: s, time } = await session({ '/a': () => ({ status: 200, body: '1' }) });
    time.advance(300);
    await s.getJson('/a');
    await s.getJson('/a');
    expect(time.waits).toEqual([REQUEST_GAP_MS - 300, REQUEST_GAP_MS]);
  });

  it('tells of an unexpected answer with the path, never the key or an id', async () => {
    const { session: s, onUnexpected } = await session({
      '/download-service/files/activity/21000000001': () => ({ status: 500 }),
    });
    await s.getBytes('/download-service/files/activity/21000000001');
    expect(onUnexpected).toHaveBeenCalledTimes(1);
    const message = String((onUnexpected.mock.calls[0] as [Error])[0].message);
    expect(message).toBe('Garmin GET /download-service/files/activity/:id answered 500');
    expect(message).not.toContain(KEY);
  });

  it('takes an answer it cannot read as unexpected, and tells of it without the body', async () => {
    const { session: s, onUnexpected } = await session({
      '/usersummary-service/v2/dailysummaries': () => ({
        status: 200,
        body: '<html>secret</html>',
      }),
    });
    expect(await s.getJson('/usersummary-service/v2/dailysummaries')).toEqual({
      ok: false,
      reason: 'unexpected',
    });
    expect(onUnexpected).toHaveBeenCalledTimes(1);
    const message = String((onUnexpected.mock.calls[0] as [Error])[0].message);
    expect(message).toBe('Garmin GET /usersummary-service/v2/dailysummaries could not be read');
    expect(message).not.toContain('secret');
  });

  it('does not tell of a refusal, a limit or no internet', async () => {
    const { session: s, onUnexpected } = await session({
      '/a': () => ({ status: 401 }),
      '/b': () => ({ status: 429 }),
      '/c': () => ({ throws: true }) as never,
    });
    await s.getJson('/a');
    await s.getJson('/b');
    await s.getJson('/c');
    expect(onUnexpected).not.toHaveBeenCalled();
  });

  it('takes the query out of a path for the log', () => {
    expect(pathForLog('/hrv-service/hrv/daily/2026-12-01/2026-12-08?x=1')).toBe(
      '/hrv-service/hrv/daily/2026-12-01/2026-12-08',
    );
  });
});
