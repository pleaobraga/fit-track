import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_COPY_BYTES, type Hello } from '@/domain/computer/protocol';

import {
  ANSWER_POLL_MS,
  CLOSE_AFTER_DONE_MS,
  CopyRefused,
  LINK_TIMEOUT_MS,
  ROOM_REFRESH_MS,
  Receiver,
  type Decision,
  type LinkState,
  type ReceiverDeps,
} from './receiver';
import type { Description, Peer, RoomApi } from './types';

const ANSWER: Description = { type: 'answer', sdp: 'v=0 answer' };
const HELLO: Hello = { t: 'hello', v: 1, identity: 'id-s23-0001', name: 'Galaxy S23', size: 6 };

class FakePeer implements Peer {
  onOpen: (() => void) | null = null;
  onMessage: ((data: string | ArrayBuffer) => void) | null = null;
  onClose: (() => void) | null = null;
  sent: unknown[] = [];
  accepted: Description | null = null;
  closed = false;
  offer = async (): Promise<Description> => ({ type: 'offer', sdp: 'v=0 offer' });
  accept = async (answer: Description) => {
    this.accepted = answer;
  };
  send = (text: string) => void this.sent.push(JSON.parse(text));
  close = () => {
    this.closed = true;
  };
  path = async () => 'host ↔ host, 16 ms';
  /** The phone's side. */
  say(message: object) {
    this.onMessage?.(JSON.stringify(message));
  }
  chunk(...bytes: number[]) {
    this.onMessage?.(new Uint8Array(bytes).buffer);
  }
}

function setup(
  options: {
    answers?: (Description | null | 'gone')[];
    decide?: Decision;
    keep?: ReceiverDeps['keep'];
  } = {},
) {
  const peers: FakePeer[] = [];
  let rooms = 0;
  const answers = [...(options.answers ?? [null, ANSWER])];
  const api: RoomApi = {
    open: vi.fn(async () => {
      rooms += 1;
      return { id: `${rooms}`.padStart(32, '0'), key: 'k'.repeat(32) };
    }),
    putOffer: vi.fn(async () => {}),
    getAnswer: vi.fn(async () => (answers.length > 0 ? answers.shift()! : null)),
  };
  const keep = vi.fn<ReceiverDeps['keep']>(options.keep ?? (async () => 'id-s23-0001'));
  const decide = vi.fn(async () => options.decide ?? ({ go: true } as Decision));
  const receiver = new Receiver({
    api,
    createPeer: () => {
      const peer = new FakePeer();
      peers.push(peer);
      return peer;
    },
    decide,
    keep,
  });
  const states: LinkState[] = [];
  receiver.subscribe((state) => states.push(state));
  const steps = () => states.map((state) => state.step);
  const peer = () => peers[peers.length - 1]!;
  return { api, keep, decide, receiver, states, steps, peer, peers };
}

/** Runs the timers and the promises they start. */
async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

async function linked(s: ReturnType<typeof setup>) {
  await s.receiver.start();
  await advance(ANSWER_POLL_MS * 2);
  s.peer().onOpen?.();
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Receiver', () => {
  it('shows the QR, links, receives the copy, keeps it and tells the phone', async () => {
    const s = setup();
    await s.receiver.start();
    expect(s.receiver.current).toEqual({
      step: 'waiting',
      link: `fittrack://ligar?s=${'1'.padStart(32, '0')}`,
    });
    expect(s.api.putOffer).toHaveBeenCalledWith('1'.padStart(32, '0'), 'k'.repeat(32), {
      type: 'offer',
      sdp: 'v=0 offer',
    });

    await advance(ANSWER_POLL_MS);
    expect(s.receiver.current.step).toBe('waiting');
    await advance(ANSWER_POLL_MS);
    expect(s.receiver.current.step).toBe('linking');
    expect(s.peer().accepted).toEqual(ANSWER);

    s.peer().onOpen?.();
    s.peer().say(HELLO);
    await advance(0);
    expect(s.decide).toHaveBeenCalledWith(HELLO);
    expect(s.peer().sent).toEqual([{ t: 'go' }]);

    s.peer().chunk(1, 2, 3);
    expect(s.receiver.current).toEqual({ step: 'receiving', received: 3, size: 6 });
    s.peer().chunk(4, 5, 6);
    s.peer().say({ t: 'end' });
    await advance(0);

    expect(s.keep).toHaveBeenCalledWith(new Uint8Array([1, 2, 3, 4, 5, 6]), HELLO, undefined);
    expect(s.receiver.current).toEqual({ step: 'done', userId: 'id-s23-0001' });
    expect(s.peer().sent).toEqual([{ t: 'go' }, { t: 'saved' }]);
    expect(s.peer().closed).toBe(false);
    await advance(CLOSE_AFTER_DONE_MS);
    expect(s.peer().closed).toBe(true);
    expect(s.steps()).toEqual([
      'waiting',
      'linking',
      'confirming',
      'receiving',
      'receiving',
      'receiving',
      'saving',
      'done',
    ]);
  });

  it('passes the name the user chose', async () => {
    const s = setup({ decide: { go: true, name: 'Galaxy S23 (2)' } });
    await linked(s);
    s.peer().say({ ...HELLO, size: 1 });
    await advance(0);
    s.peer().chunk(9);
    s.peer().say({ t: 'end' });
    await advance(0);
    expect(s.keep.mock.calls[0]?.[2]).toBe('Galaxy S23 (2)');
  });

  it('tells the phone when the user cancels', async () => {
    const s = setup({ decide: { go: false } });
    await linked(s);
    s.peer().say(HELLO);
    await advance(0);
    expect(s.peer().sent).toEqual([{ t: 'stop', reason: 'cancelled' }]);
    expect(s.receiver.current).toEqual({ step: 'failed', reason: 'cancelled' });
    expect(s.keep).not.toHaveBeenCalled();
  });

  it('replaces a room nobody answered, without a notice', async () => {
    const s = setup({ answers: [] });
    await s.receiver.start();
    const first = s.receiver.current;
    await advance(ROOM_REFRESH_MS);
    expect(s.api.open).toHaveBeenCalledTimes(2);
    expect(s.receiver.current.step).toBe('waiting');
    expect(s.receiver.current).not.toEqual(first);
    expect(s.peers[0]!.closed).toBe(true);
    expect(s.steps()).toEqual(['waiting', 'waiting']);
  });

  it('opens another room when the room is gone', async () => {
    const s = setup({ answers: ['gone'] });
    await s.receiver.start();
    await advance(ANSWER_POLL_MS);
    expect(s.api.open).toHaveBeenCalledTimes(2);
    expect(s.receiver.current.step).toBe('waiting');
  });

  it('fails when the channel does not open in time', async () => {
    const s = setup();
    await s.receiver.start();
    await advance(ANSWER_POLL_MS * 2);
    await advance(LINK_TIMEOUT_MS);
    expect(s.receiver.current).toEqual({ step: 'failed', reason: 'no-channel' });
    expect(s.peer().closed).toBe(true);
  });

  it('fails when the meeting point cannot open a room', async () => {
    const s = setup();
    vi.mocked(s.api.open).mockRejectedValueOnce(new Error('HTTP 429'));
    await s.receiver.start();
    expect(s.receiver.current).toEqual({ step: 'failed', reason: 'server' });
    expect(s.receiver.log()).toContain('HTTP 429');
  });

  it('fails when the channel closes in the middle', async () => {
    const s = setup();
    await linked(s);
    s.peer().say(HELLO);
    await advance(0);
    s.peer().chunk(1, 2);
    s.peer().onClose?.();
    expect(s.receiver.current).toEqual({ step: 'failed', reason: 'closed' });
  });

  it('refuses more data than announced, and an end before all of it', async () => {
    const more = setup();
    await linked(more);
    more.peer().say({ ...HELLO, size: 2 });
    await advance(0);
    more.peer().chunk(1, 2, 3);
    expect(more.receiver.current).toEqual({ step: 'failed', reason: 'size' });

    const less = setup();
    await linked(less);
    less.peer().say(HELLO);
    await advance(0);
    less.peer().chunk(1);
    less.peer().say({ t: 'end' });
    await advance(0);
    expect(less.receiver.current).toEqual({ step: 'failed', reason: 'size' });
    expect(less.keep).not.toHaveBeenCalled();
  });

  it('refuses a copy past the size limit before receiving it', async () => {
    const s = setup();
    await linked(s);
    s.peer().say({ ...HELLO, size: MAX_COPY_BYTES + 1 });
    await advance(0);
    expect(s.peer().sent).toEqual([{ t: 'stop', reason: 'size' }]);
    expect(s.decide).not.toHaveBeenCalled();
  });

  it('refuses another version of the messages', async () => {
    const s = setup();
    await linked(s);
    s.peer().say({ ...HELLO, v: 2 });
    await advance(0);
    expect(s.receiver.current).toEqual({ step: 'failed', reason: 'protocol' });
  });

  it('tells the phone why the copy was not kept', async () => {
    const s = setup({
      keep: async () => {
        throw new CopyRefused('newer-app', 'unknown migrations');
      },
    });
    await linked(s);
    s.peer().say({ ...HELLO, size: 1 });
    await advance(0);
    s.peer().chunk(1);
    s.peer().say({ t: 'end' });
    await advance(0);
    expect(s.peer().sent).toEqual([{ t: 'go' }, { t: 'failed', reason: 'newer-app' }]);
    expect(s.receiver.current).toEqual({ step: 'failed', reason: 'newer-app' });
  });

  it('fails on data or messages out of turn, and on an error from the phone', async () => {
    const early = setup();
    await linked(early);
    early.peer().chunk(1);
    expect(early.receiver.current).toEqual({ step: 'failed', reason: 'protocol' });

    const junk = setup();
    await linked(junk);
    junk.peer().onMessage?.('not json');
    expect(junk.receiver.current).toEqual({ step: 'failed', reason: 'protocol' });

    const error = setup();
    await linked(error);
    error.peer().say({ t: 'error', reason: 'sem espaço' });
    await advance(0);
    expect(error.receiver.current).toEqual({ step: 'failed', reason: 'phone-error' });
  });

  it('logs the steps with their times and never the data', async () => {
    const s = setup();
    await linked(s);
    await advance(0);
    s.peer().say(HELLO);
    await advance(0);
    s.peer().chunk(1, 2, 3, 4, 5, 6);
    s.peer().say({ t: 'end' });
    await advance(0);
    const log = s.receiver.log();
    expect(log).toMatch(/^\[\d+\.\d\d s\] sala aberta$/m);
    expect(log).toContain('caminho: host ↔ host, 16 ms');
    expect(log).toContain('estado: done');
    expect(log).not.toContain('v=0');
    expect(log).not.toContain('id-s23');
    expect(log).not.toContain('Galaxy');
  });

  it('does nothing after it is stopped', async () => {
    const s = setup();
    await s.receiver.start();
    s.receiver.stop();
    await advance(ANSWER_POLL_MS * 5);
    expect(s.api.getAnswer).not.toHaveBeenCalled();
    expect(s.peer().closed).toBe(true);
  });
});
