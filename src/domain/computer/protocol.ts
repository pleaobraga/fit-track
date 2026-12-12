/*
 * How the app sends a copy of its database to the site, once the two are linked (WebRTC data
 * channel `dados`, ordered and reliable). Text messages are JSON; the copy goes as binary chunks.
 *
 *   phone -> site  {t: 'hello', v, identity, name, size}
 *   site  -> phone {t: 'go'}  or  {t: 'stop', reason}
 *   phone -> site  binary chunks, then {t: 'end'}
 *   site  -> phone {t: 'saved'}  or  {t: 'failed', reason}
 *   either side    {t: 'error', reason}  (gives up)
 */

/** The version of these messages. */
export const PROTOCOL_VERSION = 1;

/** The data channel's label. */
export const CHANNEL_LABEL = 'dados';

/** The size of each binary chunk the phone sends. */
export const CHUNK_BYTES = 16 * 1024;

/** The largest copy the site takes (the database is well under a megabyte today). */
export const MAX_COPY_BYTES = 200 * 1024 * 1024;

/** The site's address, where the meeting rooms are. Never read from a QR. */
export const SITE_ORIGIN = 'https://fit-track.pleaobraga.com';

/** Why the site did not take a copy. */
export type StopReason = 'cancelled' | 'newer-app' | 'broken' | 'no-identity' | 'size' | 'other';

export type Hello = {
  t: 'hello';
  v: number;
  /** The identity of the phone's data. */
  identity: string;
  /** The phone's own name. */
  name: string;
  /** The size of the copy, in bytes. */
  size: number;
};

export type Message =
  | Hello
  | { t: 'go' }
  | { t: 'stop'; reason: StopReason }
  | { t: 'end' }
  | { t: 'saved' }
  | { t: 'failed'; reason: StopReason }
  | { t: 'error'; reason: string };

const REASONS: readonly string[] = [
  'cancelled',
  'newer-app',
  'broken',
  'no-identity',
  'size',
  'other',
];

const isReason = (value: unknown): value is StopReason =>
  typeof value === 'string' && REASONS.includes(value);

/** A text message of the channel, checked; null when it is not one. */
export function parseMessage(text: string): Message | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const m = value as Record<string, unknown>;
  switch (m.t) {
    case 'hello':
      if (
        typeof m.v !== 'number' ||
        typeof m.identity !== 'string' ||
        !/^[0-9A-Za-z-]{8,64}$/.test(m.identity) ||
        typeof m.name !== 'string' ||
        m.name.length > 100 ||
        typeof m.size !== 'number' ||
        !Number.isInteger(m.size) ||
        m.size <= 0
      ) {
        return null;
      }
      return { t: 'hello', v: m.v, identity: m.identity, name: m.name, size: m.size };
    case 'go':
    case 'end':
    case 'saved':
      return { t: m.t };
    case 'stop':
    case 'failed':
      return isReason(m.reason) ? { t: m.t, reason: m.reason } : null;
    case 'error':
      return typeof m.reason === 'string' ? { t: 'error', reason: m.reason.slice(0, 200) } : null;
    default:
      return null;
  }
}

/** The link in the site's QR: the phone's camera opens the app with it. */
export function linkFor(roomId: string): string {
  return `fittrack://ligar?s=${roomId}`;
}

/** The room id of a QR link, or null when the link is not the app's. */
export function roomOfLink(link: string): string | null {
  const match = /^fittrack:\/\/ligar\?s=([0-9a-f]{32})$/.exec(link.trim());
  return match?.[1] ?? null;
}
