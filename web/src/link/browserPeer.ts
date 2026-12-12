import { CHANNEL_LABEL } from '@/domain/computer/protocol';

import type { Description, Peer } from './types';

/** Cloudflare's STUN server: tells each side its address as the internet sees it. */
export const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];

/** How long the offer waits for the ICE candidates. */
const GATHERING_MS = 3000;

/** The site's WebRTC side, in the browser. */
export function browserPeer(): Peer {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const channel = pc.createDataChannel(CHANNEL_LABEL, { ordered: true });
  channel.binaryType = 'arraybuffer';

  const peer: Peer = {
    onOpen: null,
    onMessage: null,
    onClose: null,
    async offer() {
      await pc.setLocalDescription(await pc.createOffer());
      if (pc.iceGatheringState !== 'complete') {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, GATHERING_MS);
          pc.addEventListener('icegatheringstatechange', () => {
            if (pc.iceGatheringState === 'complete') {
              clearTimeout(timer);
              resolve();
            }
          });
        });
      }
      const local = pc.localDescription;
      if (!local) throw new Error('sem oferta local');
      return { type: 'offer', sdp: local.sdp } satisfies Description;
    },
    async accept(answer) {
      await pc.setRemoteDescription(answer);
    },
    send(text) {
      if (channel.readyState === 'open') channel.send(text);
    },
    close() {
      channel.close();
      pc.close();
    },
    async path() {
      const stats = await pc.getStats();
      let line = 'desconhecido';
      stats.forEach((report: RTCStats & Record<string, unknown>) => {
        if (report.type !== 'candidate-pair' || report.state !== 'succeeded') return;
        const local = stats.get(String(report.localCandidateId)) as { candidateType?: string };
        const remote = stats.get(String(report.remoteCandidateId)) as { candidateType?: string };
        const rtt = Number(report.currentRoundTripTime ?? 0) * 1000;
        line = `${local?.candidateType ?? '?'} ↔ ${remote?.candidateType ?? '?'}, ${rtt.toFixed(0)} ms`;
      });
      return line;
    },
  };

  channel.onopen = () => peer.onOpen?.();
  channel.onclose = () => peer.onClose?.();
  channel.onmessage = (event: MessageEvent<string | ArrayBuffer>) => peer.onMessage?.(event.data);
  return peer;
}
