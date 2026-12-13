import { CHUNK_BYTES, type Message } from '@/domain/computer/protocol';

import {
  CHANNEL_TIMEOUT_MS,
  CONFIRM_AFTER_MS,
  MAX_BUFFERED_BYTES,
  SAVE_TIMEOUT_MS,
  Sender,
  type SendState,
} from './sender';
import type { Description, MeetingPoint, PhoneChannel, PhonePeer } from './types';

const ROOM = '0123456789abcdef0123456789abcdef';
const OFFER: Description = { type: 'offer', sdp: 'v=0 offer' };
const ANSWER: Description = { type: 'answer', sdp: 'v=0 answer' };

class FakeChannel implements PhoneChannel {
  sent: (string | ArrayBuffer)[] = [];
  bufferedAmount = 0;
  onMessage: ((data: string | ArrayBuffer) => void) | null = null;
  onClose: (() => void) | null = null;
  send(data: string | ArrayBuffer) {
    this.sent.push(data);
  }
  texts(): Message[] {
    return this.sent.filter((d): d is string => typeof d === 'string').map((d) => JSON.parse(d));
  }
  bytes(): number {
    return this.sent.reduce((n, d) => n + (typeof d === 'string' ? 0 : d.byteLength), 0);
  }
  say(message: Message) {
    this.onMessage?.(JSON.stringify(message));
  }
}

class FakePeer implements PhonePeer {
  onChannel: ((channel: PhoneChannel) => void) | null = null;
  closed = false;
  answer = jest.fn(async () => ANSWER);
  close() {
    this.closed = true;
  }
}

function setup(options: { offer?: Description | null; written?: boolean; size?: number } = {}) {
  let now = 1_000;
  const timers: { at: number; run: () => void; on: boolean }[] = [];
  const peer = new FakePeer();
  const meeting: MeetingPoint = {
    offer: jest.fn(async () => (options.offer === undefined ? OFFER : options.offer)),
    answer: jest.fn(async () => options.written ?? true),
  };
  const onSaved = jest.fn();
  const bytes = new Uint8Array(options.size ?? CHUNK_BYTES * 2 + 10).map((_, i) => i % 251);
  const sender = new Sender({
    meeting,
    createPeer: () => peer,
    readCopy: async () => ({ identity: 'id-phone-0001', name: 'Galaxy S23', bytes }),
    onSaved,
    now: () => now,
    sleep: async (ms) => {
      now += ms;
    },
    later: (ms, run) => {
      const timer = { at: now + ms, run, on: true };
      timers.push(timer);
      return () => {
        timer.on = false;
      };
    },
  });
  const steps: SendState['step'][] = [];
  sender.subscribe((state) => {
    if (steps.at(-1) !== state.step) steps.push(state.step);
  });
  const advance = async (ms: number) => {
    now += ms;
    for (const timer of timers.filter((t) => t.on && t.at <= now)) {
      timer.on = false;
      timer.run();
    }
    await flush();
  };
  const channel = new FakeChannel();
  const open = async () => {
    peer.onChannel?.(channel);
    await flush();
  };
  return { sender, peer, meeting, onSaved, bytes, steps, advance, channel, open };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('Sender', () => {
  it('sends nothing before "go", then the copy, and counts it only after "saved"', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    expect(s.meeting.offer).toHaveBeenCalledWith(ROOM);
    expect(s.peer.answer).toHaveBeenCalledWith(OFFER);
    expect(s.meeting.answer).toHaveBeenCalledWith(ROOM, ANSWER);
    expect(s.sender.current).toEqual({ step: 'linking' });

    await s.open();
    expect(s.channel.texts()).toEqual([
      { t: 'hello', v: 1, identity: 'id-phone-0001', name: 'Galaxy S23', size: s.bytes.byteLength },
    ]);
    expect(s.channel.bytes()).toBe(0);

    s.channel.say({ t: 'go' });
    await flush();
    expect(s.channel.bytes()).toBe(s.bytes.byteLength);
    expect(s.channel.sent.filter((d) => typeof d !== 'string')).toHaveLength(3);
    expect(s.channel.texts().at(-1)).toEqual({ t: 'end' });
    expect(s.sender.current).toEqual({
      step: 'sending',
      sent: s.bytes.byteLength,
      size: s.bytes.byteLength,
    });
    expect(s.onSaved).not.toHaveBeenCalled();

    s.channel.say({ t: 'saved' });
    await flush();
    expect(s.sender.current).toEqual({ step: 'done' });
    expect(s.onSaved).toHaveBeenCalledWith(expect.any(Number));
    expect(s.peer.closed).toBe(true);
    expect(s.steps).toEqual(['linking', 'sending', 'done']);
  });

  it('sends the very bytes of the copy, in order', async () => {
    const s = setup({ size: CHUNK_BYTES + 3 });
    await s.sender.start(ROOM);
    await s.open();
    s.channel.say({ t: 'go' });
    await flush();
    const parts = s.channel.sent.filter((d): d is ArrayBuffer => typeof d !== 'string');
    const joined = new Uint8Array(parts.reduce((n, p) => n + p.byteLength, 0));
    let at = 0;
    for (const part of parts) {
      joined.set(new Uint8Array(part), at);
      at += part.byteLength;
    }
    expect(joined).toEqual(s.bytes);
  });

  it('waits while the channel holds too much', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.open();
    let polls = 0;
    Object.defineProperty(s.channel, 'bufferedAmount', {
      get: () => (polls++ < 3 ? MAX_BUFFERED_BYTES + 1 : 0),
    });
    s.channel.say({ t: 'go' });
    await flush();
    expect(polls).toBeGreaterThan(3);
    expect(s.channel.bytes()).toBe(s.bytes.byteLength);
  });

  it('shows "Confirme no computador" when the computer takes a while to say go (286)', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.open();
    await s.advance(CONFIRM_AFTER_MS);
    expect(s.sender.current).toEqual({ step: 'confirming' });
    s.channel.say({ t: 'go' });
    await flush();
    expect(s.sender.current.step).toBe('sending');
  });

  it('ends as "not sent" when the computer cancels, with nothing sent', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.open();
    s.channel.say({ t: 'stop', reason: 'cancelled' });
    await flush();
    expect(s.sender.current).toEqual({ step: 'cancelled' });
    expect(s.channel.bytes()).toBe(0);
    s.channel.onClose?.();
    expect(s.sender.current).toEqual({ step: 'cancelled' });
  });

  it('fails when the computer refuses the copy', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.open();
    s.channel.say({ t: 'go' });
    await flush();
    s.channel.say({ t: 'failed', reason: 'broken' });
    await flush();
    expect(s.sender.current).toEqual({ step: 'failed', reason: 'refused' });
    expect(s.onSaved).not.toHaveBeenCalled();
  });

  it('fails as expired when the room is gone or already answered', async () => {
    const gone = setup({ offer: null });
    await gone.sender.start(ROOM);
    expect(gone.sender.current).toEqual({ step: 'failed', reason: 'expired' });

    const answered = setup({ written: false });
    await answered.sender.start(ROOM);
    expect(answered.sender.current).toEqual({ step: 'failed', reason: 'expired' });
    expect(answered.peer.closed).toBe(true);
  });

  it('fails on the network when the meeting point does not answer', async () => {
    const s = setup();
    (s.meeting.offer as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await s.sender.start(ROOM);
    expect(s.sender.current).toEqual({ step: 'failed', reason: 'network' });
  });

  it('fails when the two do not find each other in 20 seconds (280 Tela 5)', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.advance(CHANNEL_TIMEOUT_MS - 1);
    expect(s.sender.current).toEqual({ step: 'linking' });
    await s.advance(1);
    expect(s.sender.current).toEqual({ step: 'failed', reason: 'no-channel' });
  });

  it('fails when the channel closes in the middle', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.open();
    s.channel.onClose?.();
    expect(s.sender.current).toEqual({ step: 'failed', reason: 'closed' });
  });

  it('fails when the computer never confirms it kept the copy', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.open();
    s.channel.say({ t: 'go' });
    await flush();
    await s.advance(SAVE_TIMEOUT_MS);
    expect(s.sender.current).toEqual({ step: 'failed', reason: 'timeout' });
  });

  it('keeps a log of steps and times, never the identity, the name or the description', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    await s.open();
    s.channel.say({ t: 'go' });
    await flush();
    s.channel.say({ t: 'saved' });
    await flush();
    const log = s.sender.log();
    expect(log).toMatch(/^\[0\.00 s\] QR lido$/m);
    expect(log).toContain('estado: done');
    expect(log).not.toContain('id-phone');
    expect(log).not.toContain('Galaxy');
    expect(log).not.toContain('v=0');
    expect(log).not.toContain(ROOM);
  });

  it('does nothing more once stopped', async () => {
    const s = setup();
    await s.sender.start(ROOM);
    s.sender.stop();
    expect(s.peer.closed).toBe(true);
    await s.open();
    expect(s.channel.sent).toEqual([]);
  });
});
