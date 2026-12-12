import {
  MAX_COPY_BYTES,
  PROTOCOL_VERSION,
  linkFor,
  parseMessage,
  type Hello,
  type Message,
  type StopReason,
} from '@/domain/computer/protocol';

import type { Peer, RoomApi } from './types';

/** How often the site asks the room for the phone's answer. */
export const ANSWER_POLL_MS = 700;
/** A room nobody answered is replaced by a new one (a new QR) after this long. */
export const ROOM_REFRESH_MS = 9.5 * 60 * 1000;
/** How long the channel has to open, and the phone to say hello, once the answer arrived. */
export const LINK_TIMEOUT_MS = 20 * 1000;
/**
 * After "saved" the phone closes the link; the site closes it only if the phone has not, so the
 * message is never cut on its way.
 */
export const CLOSE_AFTER_DONE_MS = 5 * 1000;

/** Why a try failed. Each one is a line of "Copiar log". */
export type FailReason =
  'server' | 'no-channel' | 'closed' | 'protocol' | 'phone-error' | StopReason;

export type LinkState =
  | { step: 'starting' }
  | { step: 'waiting'; link: string }
  | { step: 'linking' }
  | { step: 'confirming'; phone: Hello }
  | { step: 'receiving'; received: number; size: number }
  | { step: 'saving' }
  | { step: 'done'; userId: string }
  | { step: 'failed'; reason: FailReason };

/** What the site does with the phone's hello: go on (with a name, if the user chose one) or not. */
export type Decision = { go: true; name?: string } | { go: false };

/** Why a copy was refused when the site tried to keep it. */
export class CopyRefused extends Error {
  constructor(
    readonly reason: StopReason,
    detail: string,
  ) {
    super(detail);
  }
}

export type ReceiverDeps = {
  api: RoomApi;
  createPeer: () => Peer;
  /**
   * Whether to take this phone's copy. Resolves at once for the phone already on this computer
   * (or the first one); otherwise after the user answers (mockups 286 and 287).
   */
  decide: (phone: Hello) => Promise<Decision>;
  /** Opens, checks and keeps the copy; throws `CopyRefused` when it is not taken. Gives the user id. */
  keep: (bytes: Uint8Array, phone: Hello, name: string | undefined) => Promise<string>;
  now?: () => number;
};

/**
 * The site's side of linking with a phone (mockup 279): opens a room, shows its QR, waits for the
 * phone's answer, then receives the copy over the data channel. One receiver is one try; "Tentar
 * de novo" makes a new one.
 */
export class Receiver {
  private state: LinkState = { step: 'starting' };
  private readonly listeners = new Set<(state: LinkState) => void>();
  private readonly lines: string[] = [];
  private readonly started: number;
  private peer: Peer | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private stopped = false;
  private phone: Hello | null = null;
  private decision: Decision | null = null;
  private chunks: Uint8Array[] = [];
  private received = 0;
  private generation = 0;

  constructor(private readonly deps: ReceiverDeps) {
    this.started = this.now();
  }

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  get current(): LinkState {
    return this.state;
  }

  subscribe(listener: (state: LinkState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The steps of this try with their times, for "Copiar log". Never any data. */
  log(): string {
    return this.lines.join('\n');
  }

  private note(step: string): void {
    const seconds = ((this.now() - this.started) / 1000).toFixed(2);
    this.lines.push(`[${seconds} s] ${step}`);
  }

  private set(state: LinkState): void {
    if (this.stopped) return;
    this.state = state;
    if (state.step !== 'receiving') this.note(`estado: ${state.step}`);
    for (const listener of this.listeners) listener(state);
  }

  private later(ms: number, run: () => void): void {
    this.timers.push(setTimeout(run, ms));
  }

  private clearTimers(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
  }

  /** Starts the try: a room, its QR, and the wait. */
  async start(): Promise<void> {
    await this.openRoom();
  }

  /** Ends the try (the page closed, or "Tentar de novo"). */
  stop(): void {
    this.clearTimers();
    this.peer?.close();
    this.peer = null;
    this.stopped = true;
  }

  private fail(reason: FailReason, detail?: string): void {
    if (this.stopped || this.state.step === 'failed' || this.state.step === 'done') return;
    this.note(`falhou: ${reason}${detail ? ` (${detail})` : ''}`);
    this.set({ step: 'failed', reason });
    this.clearTimers();
    this.peer?.close();
    this.peer = null;
  }

  private async openRoom(): Promise<void> {
    const generation = ++this.generation;
    this.clearTimers();
    this.peer?.close();
    const peer = this.deps.createPeer();
    this.peer = peer;
    try {
      const [room, offer] = await Promise.all([this.deps.api.open(), peer.offer()]);
      if (this.stopped || generation !== this.generation) return;
      await this.deps.api.putOffer(room.id, room.key, offer);
      if (this.stopped || generation !== this.generation) return;
      this.note('sala aberta');
      this.wire(peer, generation);
      this.set({ step: 'waiting', link: linkFor(room.id) });
      this.later(ROOM_REFRESH_MS, () => {
        if (this.state.step === 'waiting' && generation === this.generation) {
          this.note('sala antiga trocada por uma nova');
          void this.openRoom();
        }
      });
      this.poll(room, generation);
    } catch (error) {
      if (generation === this.generation) this.fail('server', String(error));
    }
  }

  private poll(room: { id: string; key: string }, generation: number): void {
    this.later(ANSWER_POLL_MS, async () => {
      if (this.stopped || generation !== this.generation || this.state.step !== 'waiting') return;
      let answer;
      try {
        answer = await this.deps.api.getAnswer(room.id, room.key);
      } catch {
        answer = null; // A failed poll is tried again; the room's own life bounds the wait.
      }
      if (this.stopped || generation !== this.generation || this.state.step !== 'waiting') return;
      if (answer === 'gone') {
        this.note('sala sumiu, abrindo outra');
        void this.openRoom();
        return;
      }
      if (answer === null) {
        this.poll(room, generation);
        return;
      }
      this.note('resposta do celular chegou');
      this.set({ step: 'linking' });
      this.later(LINK_TIMEOUT_MS, () => {
        if (this.state.step === 'linking') this.fail('no-channel');
      });
      try {
        await this.peer?.accept(answer);
      } catch (error) {
        this.fail('protocol', String(error));
      }
    });
  }

  private wire(peer: Peer, generation: number): void {
    const mine = () => !this.stopped && generation === this.generation;
    peer.onOpen = () => {
      if (!mine()) return;
      this.note('canal aberto');
      void peer.path().then((path) => mine() && this.note(`caminho: ${path}`));
    };
    peer.onClose = () => {
      if (!mine()) return;
      const step = this.state.step;
      if (step !== 'done' && step !== 'failed' && step !== 'waiting') this.fail('closed');
    };
    peer.onMessage = (data) => {
      if (!mine()) return;
      if (typeof data === 'string') {
        const message = parseMessage(data);
        if (!message) this.fail('protocol', 'mensagem desconhecida');
        else void this.onText(message);
      } else {
        this.onChunk(new Uint8Array(data));
      }
    };
  }

  private send(message: Message): void {
    this.peer?.send(JSON.stringify(message));
  }

  private async onText(message: Message): Promise<void> {
    const step = this.state.step;
    if (message.t === 'error') {
      this.fail('phone-error', message.reason);
      return;
    }
    if (message.t === 'hello' && step === 'linking') {
      if (message.v !== PROTOCOL_VERSION) {
        this.send({ t: 'stop', reason: 'other' });
        this.fail('protocol', `versão ${message.v}`);
        return;
      }
      if (message.size > MAX_COPY_BYTES) {
        this.send({ t: 'stop', reason: 'size' });
        this.fail('size', `${message.size} bytes`);
        return;
      }
      this.phone = message;
      this.note(`celular: ${Math.round(message.size / 1024)} KB a receber`);
      this.clearTimers();
      this.set({ step: 'confirming', phone: message });
      const decision = await this.deps.decide(message);
      if ((this.state as LinkState).step !== 'confirming') return;
      if (!decision.go) {
        this.send({ t: 'stop', reason: 'cancelled' });
        this.fail('cancelled');
        return;
      }
      this.decision = decision;
      this.set({ step: 'receiving', received: 0, size: message.size });
      this.send({ t: 'go' });
      return;
    }
    if (message.t === 'end' && step === 'receiving') {
      await this.finish();
      return;
    }
    this.fail('protocol', `"${message.t}" fora de hora`);
  }

  private onChunk(chunk: Uint8Array): void {
    if (this.state.step !== 'receiving' || !this.phone) {
      this.fail('protocol', 'dados fora de hora');
      return;
    }
    this.received += chunk.byteLength;
    if (this.received > this.phone.size) {
      this.send({ t: 'failed', reason: 'size' });
      this.fail('size', 'mais dados que o anunciado');
      return;
    }
    this.chunks.push(chunk);
    this.set({ step: 'receiving', received: this.received, size: this.phone.size });
  }

  private async finish(): Promise<void> {
    const phone = this.phone;
    if (!phone) return;
    if (this.received !== phone.size) {
      this.send({ t: 'failed', reason: 'size' });
      this.fail('size', `${this.received} de ${phone.size} bytes`);
      return;
    }
    this.note('dados recebidos');
    this.set({ step: 'saving' });
    const bytes = new Uint8Array(this.received);
    let at = 0;
    for (const chunk of this.chunks) {
      bytes.set(chunk, at);
      at += chunk.byteLength;
    }
    this.chunks = [];
    try {
      const name = this.decision?.go ? this.decision.name : undefined;
      const userId = await this.deps.keep(bytes, phone, name);
      this.send({ t: 'saved' });
      this.note('guardado');
      this.set({ step: 'done', userId });
      this.clearTimers();
      this.later(CLOSE_AFTER_DONE_MS, () => this.peer?.close());
    } catch (error) {
      const reason = error instanceof CopyRefused ? error.reason : 'other';
      this.send({ t: 'failed', reason });
      this.fail(reason, error instanceof Error ? error.message : String(error));
    }
  }
}
