import type { Description, RoomApi } from './types';

const KEY_HEADER = 'X-Room-Key';

function isDescription(value: unknown): value is Description {
  if (typeof value !== 'object' || value === null) return false;
  const { type, sdp } = value as { type?: unknown; sdp?: unknown };
  return type === 'answer' && typeof sdp === 'string';
}

/** What roomApi needs of `fetch`. */
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** The meeting point of this site (same origin: the Worker under /api/). */
export function roomApi(base = '', fetcher: Fetcher = (url, init) => fetch(url, init)): RoomApi {
  return {
    async open() {
      const response = await fetcher(`${base}/api/room`, { method: 'POST' });
      if (response.status !== 201) throw new Error(`sala: HTTP ${response.status}`);
      const body = (await response.json()) as { id?: unknown; key?: unknown };
      if (typeof body.id !== 'string' || typeof body.key !== 'string') {
        throw new Error('sala: resposta inesperada');
      }
      return { id: body.id, key: body.key };
    },
    async putOffer(id, key, offer) {
      const response = await fetcher(`${base}/api/room/${id}/offer`, {
        method: 'PUT',
        headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: offer.type, sdp: offer.sdp }),
      });
      if (response.status !== 204) throw new Error(`oferta: HTTP ${response.status}`);
    },
    async getAnswer(id, key) {
      const response = await fetcher(`${base}/api/room/${id}/answer`, {
        headers: { [KEY_HEADER]: key },
      });
      if (response.status === 204) return null;
      if (response.status === 404) return 'gone';
      if (response.status !== 200) throw new Error(`resposta: HTTP ${response.status}`);
      const body: unknown = await response.json();
      if (!isDescription(body)) throw new Error('resposta: formato inesperado');
      return body;
    },
  };
}
