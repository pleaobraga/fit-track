import {
  CHUNK_BYTES,
  PROTOCOL_VERSION,
  parseMessage,
  type Message,
  type StopReason,
} from '@/domain/computer/protocol';

import type { MeetingPoint, PhoneChannel, PhoneCopy, PhonePeer } from './types';

/** Why a send did not reach the computer. */
export type SendFailure =
  /** The QR's room is gone: used already, or more than ten minutes old. */
  | 'expired'
  /** The meeting point did not answer (no internet, or the site is down). */
  | 'network'
  /** The two did not find each other within 20 seconds of the answer. */
  | 'no-channel'
  /** The link closed in the middle. */
  | 'closed'
  /** The computer did not take the copy. */
  | 'refused'
  /** The computer did not answer in time. */
  | 'timeout'
  /** The copy could not be read on the phone. */
  | 'copy';

export type SendState =
  | { step: 'starting' }
  | { step: 'linking' }
  /** The computer keeps another phone's data and asks there first (mockup 286, Tela 2). */
  | { step: 'confirming' }
  | { step: 'sending'; sent: number; size: number }
  | { step: 'done' }
  /** Cancelled on the computer: nothing left the phone (286, Tela 2). */
  | { step: 'cancelled' }
  | { step: 'failed'; reason: SendFailure };

export type SenderDeps = {
  meeting: MeetingPoint;
  createPeer(): PhonePeer;
  /** The copy of the database, with its identity (made before the copy, so the copy has it). */
  readCopy(): Promise<PhoneCopy>;
  /** Called once the computer says it kept the copy. */
  onSaved(at: number): void;
  now(): number;
  sleep(ms: number): Promise<void>;
  /** Runs `run` after `ms`; returns a function that cancels it. */
  later(ms: number, run: () => void): () => void;
};

/** From the answer to an open channel (280 Tela 5: "Depois de 20 segundos sem se acharem"). */
export const CHANNEL_TIMEOUT_MS = 20_000;
/** "Confirme no computador" shows only if the computer has not said "go" by then. */
export const CONFIRM_AFTER_MS = 800;
/** How long the computer may take to decide (someone has to be there). */
export const DECIDE_TIMEOUT_MS = 3 * 60_000;
/** How long the computer may take to check and keep the copy once it is all there. */
export const SAVE_TIMEOUT_MS = 30_000;
/** Above this many bytes waiting in the channel, the phone waits before sending more. */
export const MAX_BUFFERED_BYTES = 1024 * 1024;

const REFUSED: readonly StopReason[] = ['newer-app', 'broken', 'no-identity', 'size', 'other'];

/**
 * Sends this phone's copy to the computer whose QR was read (mockup 280, Telas 3 to 5): reads the
 * site's offer from the meeting point, answers, and once the site's channel opens says who it is;
 * the copy goes only after the site's "go" (286), and counts as sent only after its "saved".
 */
export class Sender {
  private state: SendState = { step: 'starting' };
  private listeners = new Set<(state: SendState) => void>();
  private peer: PhonePeer | null = null;
  private channel: PhoneChannel | null = null;
  private copy: PhoneCopy | null = null;
  private timers = new Set<() => void>();
  private lines: string[] = [];
  private startedAt = 0;
  private stopped = false;

  constructor(private readonly deps: SenderDeps) {}

  get current(): SendState {
    return this.state;
  }

  subscribe(listener: (state: SendState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** What happened, step by step with times, for "Copiar log". Never data, names or addresses. */
  log(): string {
    return this.lines.join('\n');
  }

  async start(room: string): Promise<void> {
    this.startedAt = this.deps.now();
    this.note('QR lido');
    let offer;
    try {
      offer = await this.deps.meeting.offer(room);
    } catch (error) {
      this.fail('network', String(error));
      return;
    }
    if (this.stopped) return;
    if (!offer) {
      this.fail('expired', 'sala não encontrada');
      return;
    }
    this.note('oferta do computador lida');
    const peer = this.deps.createPeer();
    this.peer = peer;
    peer.onChannel = (channel) => void this.onChannel(channel);
    try {
      const answer = await peer.answer(offer);
      if (this.stopped) return;
      const written = await this.deps.meeting.answer(room, answer);
      if (this.stopped) return;
      if (!written) {
        this.fail('expired', 'sala já respondida ou vencida');
        return;
      }
    } catch (error) {
      this.fail('network', String(error));
      return;
    }
    this.note('resposta enviada');
    if (this.state.step === 'starting') this.set({ step: 'linking' });
    this.after(CHANNEL_TIMEOUT_MS, () => {
      if (!this.channel) this.fail('no-channel');
    });
  }

  /** Gives up: the screen was left. Nothing more is sent. */
  stop(): void {
    this.stopped = true;
    this.clearTimers();
    this.peer?.close();
  }

  private async onChannel(channel: PhoneChannel): Promise<void> {
    if (this.stopped || this.channel) return;
    this.channel = channel;
    this.clearTimers();
    this.note('canal aberto');
    if (this.state.step === 'starting') this.set({ step: 'linking' });
    channel.onClose = () => {
      const step = this.state.step;
      if (step !== 'done' && step !== 'cancelled' && step !== 'failed') this.fail('closed');
    };
    channel.onMessage = (data) => {
      if (typeof data !== 'string') return;
      const message = parseMessage(data);
      if (message) void this.onText(message);
    };
    try {
      this.copy = await this.deps.readCopy();
    } catch (error) {
      this.send({ t: 'error', reason: 'copy' });
      this.fail('copy', String(error));
      return;
    }
    if (this.stopped) return;
    const { identity, name, bytes } = this.copy;
    this.note(`cópia pronta: ${Math.round(bytes.byteLength / 1024)} KB`);
    this.send({ t: 'hello', v: PROTOCOL_VERSION, identity, name, size: bytes.byteLength });
    this.after(CONFIRM_AFTER_MS, () => {
      if (this.state.step === 'linking') this.set({ step: 'confirming' });
    });
    this.after(DECIDE_TIMEOUT_MS, () => {
      if (this.state.step === 'linking' || this.state.step === 'confirming')
        this.fail('timeout', 'sem resposta do computador');
    });
  }

  private async onText(message: Message): Promise<void> {
    const step = this.state.step;
    if (message.t === 'go' && (step === 'linking' || step === 'confirming')) {
      this.clearTimers();
      await this.sendCopy();
      return;
    }
    if (message.t === 'stop') {
      if (message.reason === 'cancelled') {
        this.note('cancelado no computador');
        this.clearTimers();
        this.set({ step: 'cancelled' });
        this.peer?.close();
      } else {
        this.fail('refused', message.reason);
      }
      return;
    }
    if (message.t === 'saved' && step === 'sending') {
      this.clearTimers();
      const at = this.deps.now();
      this.deps.onSaved(at);
      this.note('guardado no computador');
      this.set({ step: 'done' });
      this.peer?.close();
      return;
    }
    if (message.t === 'failed') {
      this.fail('refused', REFUSED.includes(message.reason) ? message.reason : 'other');
      return;
    }
    if (message.t === 'error') {
      this.fail('refused', `erro no computador: ${message.reason}`);
    }
  }

  private async sendCopy(): Promise<void> {
    const channel = this.channel;
    const bytes = this.copy?.bytes;
    if (!channel || !bytes) return;
    const size = bytes.byteLength;
    this.note('mandando');
    this.set({ step: 'sending', sent: 0, size });
    for (let at = 0; at < size; at += CHUNK_BYTES) {
      while (channel.bufferedAmount > MAX_BUFFERED_BYTES) {
        await this.deps.sleep(5);
        if (this.stopped || this.state.step !== 'sending') return;
      }
      if (this.stopped || this.state.step !== 'sending') return;
      const end = Math.min(at + CHUNK_BYTES, size);
      channel.send(bytes.slice(at, end).buffer as ArrayBuffer);
      this.set({ step: 'sending', sent: end, size });
    }
    this.send({ t: 'end' });
    this.note('tudo mandado, esperando o computador guardar');
    this.after(SAVE_TIMEOUT_MS, () => {
      if (this.state.step === 'sending') this.fail('timeout', 'o computador não confirmou');
    });
  }

  private send(message: Message): void {
    try {
      this.channel?.send(JSON.stringify(message));
    } catch {
      // The channel is already closing; its close says what happened.
    }
  }

  private fail(reason: SendFailure, detail?: string): void {
    if (
      this.state.step === 'failed' ||
      this.state.step === 'done' ||
      this.state.step === 'cancelled'
    )
      return;
    this.note(`não deu: ${reason}${detail ? ` (${detail})` : ''}`);
    this.clearTimers();
    this.set({ step: 'failed', reason });
    this.peer?.close();
  }

  private set(state: SendState): void {
    if (this.stopped) return;
    const before = this.state.step;
    this.state = state;
    if (state.step !== before) this.note(`estado: ${state.step}`);
    for (const listener of this.listeners) listener(state);
  }

  private note(text: string): void {
    const seconds = ((this.deps.now() - this.startedAt) / 1000).toFixed(2);
    this.lines.push(`[${seconds} s] ${text}`);
  }

  private after(ms: number, run: () => void): void {
    const cancel = this.deps.later(ms, () => {
      this.timers.delete(cancel);
      run();
    });
    this.timers.add(cancel);
  }

  private clearTimers(): void {
    for (const cancel of this.timers) cancel();
    this.timers.clear();
  }
}
