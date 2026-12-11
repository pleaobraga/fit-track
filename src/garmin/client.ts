import { fetch as expoFetch } from 'expo/fetch';

import type { SyncReason } from '@/domain/garmin/types';

/*
 * The read-only client of Garmin's personal API. The key goes only into the token request's
 * header; the access it gives goes only into the GET headers and stays in memory for one sync.
 * Every failure comes back as a value. Nothing here logs a header or a body.
 */

export const GARMIN_BASE = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';

/** Two requests never start less than this apart. */
export const REQUEST_GAP_MS = 1000;
/** A request that has not answered by then counts as no internet. */
export const REQUEST_TIMEOUT_MS = 30_000;

export type Failure = Exclude<SyncReason, 'ok'>;
export type Result<T> = { ok: true; value: T } | { ok: false; reason: Failure };

type FetchLike = (
  url: string,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; signal: AbortSignal },
) => Promise<{
  status: number;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

export type ClientOptions = {
  fetch?: FetchLike;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
  /** Told of an answer nobody expected (not a refusal, a limit or no internet). */
  onUnexpected?: (error: Error) => void;
};

export type GarminSession = {
  getJson(path: string, params?: Record<string, string | number>): Promise<Result<unknown>>;
  getBytes(path: string): Promise<Result<Uint8Array | null>>;
};

const defaultWait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** An answer that came whole but is not what was asked for (not JSON). */
class Unreadable extends Error {}

function reasonOf(status: number): Failure {
  if (status === 401 || status === 403) return 'refused';
  if (status === 429) return 'limited';
  return 'unexpected';
}

/** The path with long numbers (activity ids) taken out, for the error log. */
export function pathForLog(path: string): string {
  return path.split('?')[0]?.replace(/\d{5,}/g, ':id') ?? '';
}

function urlOf(path: string, params?: Record<string, string | number>): string {
  const query = Object.entries(params ?? {})
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return `${GARMIN_BASE}${path}${query === '' ? '' : `?${query}`}`;
}

/** One client: the gap between requests is kept across its sessions. */
export function createGarminClient(options: ClientOptions = {}) {
  const doFetch = options.fetch ?? (expoFetch as unknown as FetchLike);
  const now = options.now ?? Date.now;
  const wait = options.wait ?? defaultWait;
  let lastStartAt = -Infinity;
  const ANY_TYPE = '*/*';

  async function request<T>(
    method: 'GET' | 'POST',
    path: string,
    url: string,
    authorization: string,
    read: (response: Awaited<ReturnType<FetchLike>>) => Promise<T>,
    accept = 'application/json',
  ): Promise<Result<T | null>> {
    const gap = lastStartAt + REQUEST_GAP_MS - now();
    if (gap > 0) await wait(gap);
    lastStartAt = now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await doFetch(url, {
        method,
        headers: {
          Accept: accept,
          Authorization: authorization,
        },
        signal: controller.signal,
      });
      if (response.status === 204) return { ok: true, value: null };
      if (response.status < 200 || response.status >= 300) {
        const reason = reasonOf(response.status);
        if (reason === 'unexpected') {
          options.onUnexpected?.(
            new Error(`Garmin ${method} ${pathForLog(path)} answered ${response.status}`),
          );
        }
        return { ok: false, reason };
      }
      return { ok: true, value: await read(response) };
    } catch (error) {
      if (error instanceof Unreadable) {
        options.onUnexpected?.(new Error(`Garmin ${method} ${pathForLog(path)} could not be read`));
        return { ok: false, reason: 'unexpected' };
      }
      // A network error, a timeout, or a body cut off on the way: all mean "try later".
      return { ok: false, reason: 'offline' };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Asks for an access with the key. The key is in this request's header and nowhere else. */
  async function openSession(key: string): Promise<Result<GarminSession>> {
    const token = await request(
      'POST',
      TOKEN_PATH,
      urlOf(TOKEN_PATH),
      `ApiKey ${key}`,
      (r) => r.text(),
      ANY_TYPE,
    );
    if (!token.ok) return token;
    const access = (token.value ?? '').trim().replace(/^"|"$/g, '');
    if (access === '') return { ok: false, reason: 'unexpected' };
    const bearer = `Bearer ${access}`;
    return {
      ok: true,
      value: {
        async getJson(path, params) {
          const result = await request('GET', path, urlOf(path, params), bearer, async (r) => {
            const body = await r.text();
            if (body.trim() === '') return null;
            try {
              return JSON.parse(body) as unknown;
            } catch {
              throw new Unreadable();
            }
          });
          return result;
        },
        async getBytes(path) {
          // A file asked as JSON is refused with 406: it is asked as any type.
          return request(
            'GET',
            path,
            urlOf(path),
            bearer,
            async (r) => {
              const bytes = new Uint8Array(await r.arrayBuffer());
              return bytes.length === 0 ? null : bytes;
            },
            ANY_TYPE,
          );
        },
      },
    };
  }

  return { openSession };
}
