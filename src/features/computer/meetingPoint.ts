import { SITE_ORIGIN } from '@/domain/computer/protocol';

import type { Description, MeetingPoint } from './types';

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** How long the phone waits for an offer that is not written yet (the site writes it first). */
export const OFFER_WAIT_MS = 5_000;
const OFFER_POLL_MS = 500;

function isDescription(value: unknown, type: Description['type']): value is Description {
  if (typeof value !== 'object' || value === null) return false;
  const { type: kind, sdp } = value as { type?: unknown; sdp?: unknown };
  return kind === type && typeof sdp === 'string' && sdp.startsWith('v=0');
}

/**
 * The site's meeting rooms, seen from the phone (`web/worker/api.ts`): the phone knows only the
 * room id of the QR. It reads the offer and writes the answer; the room key stays on the computer.
 * The address is the site's own, never one read from a QR.
 */
export function meetingPoint(
  fetcher: Fetcher = fetch,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): MeetingPoint {
  const url = (room: string, part: 'offer' | 'answer') => `${SITE_ORIGIN}/api/room/${room}/${part}`;
  return {
    async offer(room) {
      for (let waited = 0; ; waited += OFFER_POLL_MS) {
        const response = await fetcher(url(room, 'offer'));
        if (response.status === 404) return null;
        if (response.status === 200) {
          const value: unknown = JSON.parse(await response.text());
          if (!isDescription(value, 'offer')) throw new Error('oferta inválida');
          return { type: 'offer', sdp: value.sdp };
        }
        if (response.status !== 204) throw new Error(`ponto de encontro: ${response.status}`);
        if (waited >= OFFER_WAIT_MS) return null;
        await sleep(OFFER_POLL_MS);
      }
    },
    async answer(room, description) {
      const response = await fetcher(url(room, 'answer'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: description.type, sdp: description.sdp }),
      });
      if (response.status === 204) return true;
      if (response.status === 404 || response.status === 409) return false;
      throw new Error(`ponto de encontro: ${response.status}`);
    },
  };
}
