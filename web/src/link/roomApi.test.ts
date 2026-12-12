import { describe, expect, it, vi } from 'vitest';

import { roomApi, type Fetcher } from './roomApi';

const ID = 'a'.repeat(32);
const KEY = 'b'.repeat(32);

function fetcher(...responses: Response[]) {
  return vi.fn<Fetcher>(async () => responses.shift() ?? new Response(null, { status: 500 }));
}

describe('roomApi', () => {
  it('opens a room', async () => {
    const f = fetcher(Response.json({ id: ID, key: KEY }, { status: 201 }));
    expect(await roomApi('', f).open()).toEqual({ id: ID, key: KEY });
    expect(f).toHaveBeenCalledWith('/api/room', { method: 'POST' });
  });

  it('fails when the room is not opened', async () => {
    await expect(roomApi('', fetcher(new Response(null, { status: 429 }))).open()).rejects.toThrow(
      '429',
    );
  });

  it('writes the offer with the key, as JSON', async () => {
    const f = fetcher(new Response(null, { status: 204 }));
    await roomApi('', f).putOffer(ID, KEY, { type: 'offer', sdp: 'v=0' });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe(`/api/room/${ID}/offer`);
    expect(init?.method).toBe('PUT');
    expect((init?.headers as Record<string, string>)['X-Room-Key']).toBe(KEY);
    expect(init?.body).toBe('{"type":"offer","sdp":"v=0"}');
  });

  it('reads the answer: not yet, there, or gone', async () => {
    const api = roomApi(
      '',
      fetcher(
        new Response(null, { status: 204 }),
        Response.json({ type: 'answer', sdp: 'v=0' }),
        new Response(null, { status: 404 }),
        Response.json({ type: 'offer', sdp: 'v=0' }),
      ),
    );
    expect(await api.getAnswer(ID, KEY)).toBeNull();
    expect(await api.getAnswer(ID, KEY)).toEqual({ type: 'answer', sdp: 'v=0' });
    expect(await api.getAnswer(ID, KEY)).toBe('gone');
    await expect(api.getAnswer(ID, KEY)).rejects.toThrow();
  });
});
