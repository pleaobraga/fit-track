/** A WebRTC session description as it travels through the room. */
export type Description = { type: 'offer' | 'answer'; sdp: string };

/** The meeting point (the Worker). */
export type RoomApi = {
  open(): Promise<{ id: string; key: string }>;
  putOffer(id: string, key: string, offer: Description): Promise<void>;
  /** The answer, null while the phone has not written it, 'gone' when the room is no more. */
  getAnswer(id: string, key: string): Promise<Description | null | 'gone'>;
};

/** The site's side of one WebRTC link, with its data channel. */
export type Peer = {
  /** The offer, with the ICE candidates gathered in the time given. */
  offer(): Promise<Description>;
  accept(answer: Description): Promise<void>;
  send(text: string): void;
  close(): void;
  /** How the two are linked (candidate types, round trip), for the log. Never addresses. */
  path(): Promise<string>;
  onOpen: (() => void) | null;
  onMessage: ((data: string | ArrayBuffer) => void) | null;
  onClose: (() => void) | null;
};
