import { CHANNEL_LABEL } from '@/domain/computer/protocol';
import { RTCPeerConnection, RTCSessionDescription } from 'react-native-webrtc';

import type { Description, PhoneChannel, PhonePeer } from './types';

/** Cloudflare's STUN, the same as the site's. */
const ICE_SERVERS = [{ urls: 'stun:stun.cloudflare.com:3478' }];
/** At most this long gathering candidates before the answer goes (the proof's 3 s). */
const GATHER_MS = 3_000;

type NativeChannel = {
  label: string;
  readyState: string;
  bufferedAmount: number;
  binaryType: string;
  send(data: string | ArrayBuffer): void;
  addEventListener(type: 'open' | 'close', listener: () => void): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
};

type Events = {
  addEventListener(
    type: 'datachannel',
    listener: (event: { channel: NativeChannel }) => void,
  ): void;
  addEventListener(type: 'icegatheringstatechange', listener: () => void): void;
};

function wrap(native: NativeChannel): PhoneChannel {
  const channel: PhoneChannel = {
    send: (data) => native.send(data),
    get bufferedAmount() {
      return native.bufferedAmount;
    },
    onMessage: null,
    onClose: null,
  };
  native.addEventListener('message', (event) => {
    const data = event.data;
    if (typeof data === 'string' || data instanceof ArrayBuffer) channel.onMessage?.(data);
  });
  native.addEventListener('close', () => channel.onClose?.());
  return channel;
}

/** The phone's side of the link, with react-native-webrtc: it answers the site's offer. */
export function createRtcPeer(): PhonePeer {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const events = pc as unknown as Events;
  const peer: PhonePeer = {
    onChannel: null,
    async answer(offer: Description) {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await pc.setLocalDescription(await pc.createAnswer());
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') return resolve();
        const timer = setTimeout(resolve, GATHER_MS);
        events.addEventListener('icegatheringstatechange', () => {
          if (pc.iceGatheringState !== 'complete') return;
          clearTimeout(timer);
          resolve();
        });
      });
      const local = pc.localDescription;
      if (!local?.sdp) throw new Error('sem resposta local');
      return { type: 'answer', sdp: local.sdp };
    },
    close() {
      pc.close();
    },
  };
  events.addEventListener('datachannel', (event) => {
    const native = event.channel;
    if (native.label !== CHANNEL_LABEL) return;
    native.binaryType = 'arraybuffer';
    const ready = () => peer.onChannel?.(wrap(native));
    if (native.readyState === 'open') ready();
    else native.addEventListener('open', ready);
  });
  return peer;
}
