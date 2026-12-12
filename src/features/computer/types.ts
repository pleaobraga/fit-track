/** One side of a WebRTC handshake, as the meeting point keeps it. */
export type Description = { type: 'offer' | 'answer'; sdp: string };

/** The site's data channel, once open on the phone. */
export type PhoneChannel = {
  send(data: string | ArrayBuffer): void;
  /** Bytes queued and not yet sent (back-pressure). */
  readonly bufferedAmount: number;
  onMessage: ((data: string | ArrayBuffer) => void) | null;
  onClose: (() => void) | null;
};

/** The phone's side of the link (react-native-webrtc in the app, a fake in tests). */
export type PhonePeer = {
  /** Takes the site's offer and gives the answer, with the candidates gathered in the time given. */
  answer(offer: Description): Promise<Description>;
  /** Called once the site's channel is open. */
  onChannel: ((channel: PhoneChannel) => void) | null;
  close(): void;
};

/** The meeting point, seen from the phone: it reads the offer and writes the answer. */
export type MeetingPoint = {
  /** The site's offer; null when the room is gone (used or older than ten minutes). */
  offer(room: string): Promise<Description | null>;
  /** False when the room is gone or already answered. */
  answer(room: string, description: Description): Promise<boolean>;
};

/** This phone's copy, ready to go: whose data it is, the phone's name and the bytes. */
export type PhoneCopy = { identity: string; name: string; bytes: Uint8Array };
