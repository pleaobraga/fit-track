// Proof only (spike/prova-webrtc): reads the QR code of a page on the computer (or is opened by
// its link), connects over WebRTC and sends a copy of this app's database, then a 4 MB test block
// to measure the speed. Nothing is typed. Never merged.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File, Paths } from 'expo-file-system';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { RTCPeerConnection, RTCSessionDescription } from 'react-native-webrtc';

import { useDb } from '@/db/DbProvider';
import { useColors } from '@/theme/ThemeProvider';
import { AppText } from '@/ui/AppText';
import { Screen } from '@/ui/Screen';

const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
const CHUNK = 16 * 1024;
const TEST_SIZE = 4 * 1024 * 1024;

type RawClient = { execSync: (sql: string) => void };
type Channel = {
  readyState: string;
  bufferedAmount: number;
  send: (data: string | ArrayBuffer) => void;
  addEventListener: (type: string, listener: () => void) => void;
};
type Target = { room: string; meeting: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reads `fittrackprova://prova?r=ROOM&m=MEETING_URL`; anything else is not ours. */
function parseLink(link: string): Target | null {
  if (!link.startsWith('fittrackprova://prova?')) return null;
  const params = new Map(
    link
      .slice(link.indexOf('?') + 1)
      .split('&')
      .map((pair) => pair.split('=').map((part) => decodeURIComponent(part)) as [string, string]),
  );
  const room = params.get('r');
  const meeting = params.get('m');
  return room && meeting ? { room, meeting } : null;
}

export default function ProvaScreen() {
  const colors = useColors();
  const router = useRouter();
  const db = useDb() as unknown as { $client: RawClient };
  const params = useLocalSearchParams<{ r?: string; m?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const started = useRef(0);
  const lastRoom = useRef('');

  const say = (text: string, target?: Target) => {
    const at = ((Date.now() - started.current) / 1000).toFixed(2);
    setLines((all) => [...all, `[${at} s] ${text}`]);
    if (target) {
      void fetch(`${target.meeting}/room/${target.room}/log`, { method: 'POST', body: text }).catch(
        () => {},
      );
    }
  };

  async function copyDatabase(): Promise<Uint8Array> {
    const copy = new File(Paths.cache, 'prova-banco.db');
    if (copy.exists) copy.delete();
    const path = decodeURI(copy.uri.replace(/^file:\/\//, ''));
    db.$client.execSync(`VACUUM INTO '${path.replace(/'/g, "''")}'`);
    const bytes = await copy.bytes();
    copy.delete();
    return bytes;
  }

  async function sendAll(channel: Channel, kind: string, bytes: Uint8Array, target: Target) {
    const t0 = Date.now();
    channel.send(JSON.stringify({ start: true, kind, size: bytes.byteLength }));
    for (let at = 0; at < bytes.byteLength; at += CHUNK) {
      while (channel.bufferedAmount > 1024 * 1024) await sleep(5);
      channel.send(bytes.slice(at, Math.min(at + CHUNK, bytes.byteLength)).buffer);
    }
    while (channel.bufferedAmount > 0) await sleep(10);
    const ms = Date.now() - t0;
    channel.send(JSON.stringify({ end: true, ms }));
    say(
      `${kind}: ${(bytes.byteLength / 1024).toFixed(0)} KB enviados em ${(ms / 1000).toFixed(2)} s`,
      target,
    );
  }

  async function connect(target: Target) {
    if (lastRoom.current === target.room) return;
    lastRoom.current = target.room;
    setScanning(false);
    setBusy(true);
    setLines([]);
    started.current = Date.now();
    try {
      say('QR lido, procurando a oferta do computador', target);
      const response = await fetch(`${target.meeting}/room/${target.room}/offer`);
      if (!response.ok) throw new Error(`oferta não encontrada (${response.status})`);
      const offer = JSON.parse(await response.text());
      const pc = new RTCPeerConnection({ iceServers: ICE });
      const pcEvents = pc as unknown as {
        addEventListener: (type: string, listener: (event: { channel?: Channel }) => void) => void;
      };
      pcEvents.addEventListener('iceconnectionstatechange', () =>
        say(`ICE: ${pc.iceConnectionState}`, target),
      );
      const opened = new Promise<Channel>((resolve) => {
        pcEvents.addEventListener('datachannel', (event) => {
          const channel = event.channel as Channel;
          if (channel.readyState === 'open') resolve(channel);
          else channel.addEventListener('open', () => resolve(channel));
        });
      });
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await pc.setLocalDescription(await pc.createAnswer());
      const gathering = Date.now();
      while (pc.iceGatheringState !== 'complete' && Date.now() - gathering < 3000) await sleep(50);
      await fetch(`${target.meeting}/room/${target.room}/answer`, {
        method: 'POST',
        body: JSON.stringify(pc.localDescription),
      });
      say('resposta enviada, ligando', target);
      const channel = await Promise.race([
        opened,
        sleep(20000).then(() => {
          throw new Error('o canal não abriu em 20 s');
        }),
      ]);
      say('canal aberto', target);
      const database = await copyDatabase();
      say(`banco copiado: ${(database.byteLength / 1024).toFixed(0)} KB`, target);
      await sendAll(channel, 'banco', database, target);
      const test = new Uint8Array(TEST_SIZE);
      for (let i = 0; i < test.length; i++) test[i] = (i * 31 + 7) & 0xff;
      await sendAll(channel, 'teste', test, target);
      say('pronto', target);
      await sleep(3000);
      pc.close();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      say(`erro: ${message}`, target);
    } finally {
      setBusy(false);
    }
  }

  // Opened by the QR's link (the phone's own camera app, or a link): connects at once.
  useEffect(() => {
    if (params.r && params.m) void connect({ room: params.r, meeting: params.m });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.r, params.m]);

  async function startScanning() {
    if (!permission?.granted) {
      const answer = await requestPermission();
      if (!answer.granted) return;
    }
    lastRoom.current = '';
    setScanning(true);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <AppText variant="body" color={colors.accent}>
            ‹ Voltar
          </AppText>
        </Pressable>
        <AppText variant="title">Prova: ligar ao computador</AppText>
        <AppText variant="body" color={colors.textMuted}>
          Aponte para o QR code da página do computador.
        </AppText>
        {scanning ? (
          <View style={styles.camera}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                const target = parseLink(data);
                if (target) void connect(target);
              }}
            />
          </View>
        ) : (
          <Pressable
            disabled={busy}
            onPress={() => void startScanning()}
            style={[styles.button, { backgroundColor: busy ? colors.surface2 : colors.accentFill }]}
          >
            <AppText variant="heading" color={colors.onAccent}>
              {busy ? 'Ligando…' : 'Ler QR code'}
            </AppText>
          </Pressable>
        )}
        <View style={[styles.log, { backgroundColor: colors.surface1 }]}>
          {lines.map((line, index) => (
            <AppText key={index} variant="caption" color={colors.textMuted}>
              {line}
            </AppText>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 14 },
  back: { minHeight: 48, justifyContent: 'center' },
  camera: { height: 320, borderRadius: 16, overflow: 'hidden' },
  button: { minHeight: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  log: { borderRadius: 12, padding: 12, gap: 4, minHeight: 120 },
});
