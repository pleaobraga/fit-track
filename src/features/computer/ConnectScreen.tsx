import * as Clipboard from 'expo-clipboard';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { recordSentToComputer } from '@/db/repositories/computer';
import type { Db } from '@/db/types';
import { roomOfLink } from '@/domain/computer/protocol';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon, type IconName } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';

import { failureText, progressText, type ConnectFailure } from './connectTexts';
import { meetingPoint } from './meetingPoint';
import { readCopy } from './readCopy';
import { createRtcPeer } from './rtcPeer';
import { Sender, type SendState, type SenderDeps } from './sender';

/** What the screen shows: the camera, a send under way, or how it ended. */
type Shown =
  | { kind: 'camera' }
  | { kind: 'send'; state: SendState }
  | { kind: 'failed'; reason: ConnectFailure };

/** The real parts of a send; tests give their own. */
export function appSenderDeps(db: Db): SenderDeps {
  return {
    meeting: meetingPoint(),
    createPeer: createRtcPeer,
    readCopy: () => readCopy(db),
    onSaved: (at) => recordSentToComputer(db, at),
    now: Date.now,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    later: (ms, run) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    },
  };
}

type Props = { deps?: (db: Db) => SenderDeps };

/**
 * Configurações › Ligar ao computador (mockup 280, Telas 2 to 5; 286 Tela 2): the camera reads the
 * site's QR and the copy goes straight away. Also opened by the QR's link, `fittrack://ligar?s=…`,
 * from the phone's own camera: then "Concluir" goes to Treinos.
 */
export default function ConnectScreen({ deps = appSenderDeps }: Props) {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ s?: string }>();
  const fromLink = params.s !== undefined;
  const linkRoom = fromLink ? roomOfLink(`fittrack://ligar?s=${params.s}`) : null;
  const [view, setView] = useState<Shown>(() =>
    !fromLink
      ? { kind: 'camera' }
      : linkRoom === null
        ? { kind: 'failed', reason: 'link' }
        : { kind: 'send', state: { step: 'starting' } },
  );
  const sender = useRef<Sender | null>(null);
  const log = useRef(fromLink && linkRoom === null ? 'link do QR: não é do fit-track' : '');

  /** Starts a send to `room`; what the screen shows follows the sender's states. */
  const launch = useCallback(
    (room: string) => {
      sender.current?.stop();
      const next = new Sender(deps(db));
      sender.current = next;
      next.subscribe((state) => {
        log.current = next.log();
        setView(
          state.step === 'failed'
            ? { kind: 'failed', reason: state.reason }
            : { kind: 'send', state },
        );
      });
      void next.start(room);
    },
    [db, deps],
  );

  const onRead = (data: string) => {
    const room = roomOfLink(data);
    if (room === null) {
      log.current = 'QR lido: não é do fit-track';
      setView({ kind: 'failed', reason: 'link' });
      return;
    }
    setView({ kind: 'send', state: { step: 'starting' } });
    launch(room);
  };

  // Opened by the QR's link: the room comes in the link, checked before anything. A new link
  // mounts the screen again (`app/ligar.tsx` keys it by the room).
  useEffect(() => {
    if (linkRoom !== null) launch(linkRoom);
  }, [linkRoom, launch]);

  // Leaving the screen stops whatever is under way.
  useEffect(() => () => sender.current?.stop(), []);

  const finish = () => {
    if (fromLink || !router.canGoBack()) router.replace('/');
    else router.back();
  };

  const copyLog = async () => {
    await Clipboard.setStringAsync(log.current);
    toast.show({ message: 'Log copiado' });
  };

  return (
    <Screen>
      <Pressable
        onPress={finish}
        accessibilityRole="button"
        accessibilityLabel={fromLink ? 'Voltar' : 'Voltar para Configurações'}
        hitSlop={8}
        style={styles.back}
      >
        <Icon name="back" size={18} color={colors.accent} />
        <AppText variant="body" color={colors.accent}>
          {fromLink ? 'Voltar' : 'Configurações'}
        </AppText>
      </Pressable>
      <AppText variant="title" style={styles.title}>
        Ligar ao computador
      </AppText>

      {view.kind === 'camera' ? (
        <QrCamera onRead={onRead} />
      ) : view.kind === 'failed' ? (
        <>
          <Middle
            icon="circle-alert"
            tone="danger"
            title="Não deu para ligar"
            text={failureText(view.reason)}
          />
          <View style={styles.foot}>
            <Button
              label="Ler o QR de novo"
              variant="primary"
              onPress={() => {
                sender.current?.stop();
                sender.current = null;
                setView({ kind: 'camera' });
              }}
            />
            <Button label="Copiar log" variant="outline" icon="copy" onPress={copyLog} />
          </View>
        </>
      ) : (
        <SendView state={view.state} onDone={finish} />
      )}
    </Screen>
  );
}

function SendView({ state, onDone }: { state: SendState; onDone: () => void }) {
  const styles = useThemedStyles(createStyles);
  const colors = useColors();
  if (state.step === 'done') {
    return (
      <>
        <Middle
          icon="check"
          tone="up"
          title="Dados no computador"
          text="Os seus treinos já aparecem no computador. Para trazer o que mudar, leia o QR de novo."
        />
        <View style={styles.foot}>
          <Button label="Concluir" variant="primary" onPress={onDone} />
        </View>
      </>
    );
  }
  if (state.step === 'cancelled') {
    return (
      <>
        <Middle
          icon="monitor"
          tone="muted"
          title="Não foi mandado"
          text="Cancelado no computador. Nada saiu deste celular."
        />
        <View style={styles.foot}>
          <Button label="Concluir" variant="primary" onPress={onDone} />
        </View>
      </>
    );
  }
  if (state.step === 'confirming') {
    return (
      <Middle
        icon="monitor"
        tone="accent"
        title="Confirme no computador"
        text="Ele já guarda os dados de outro celular. Os seus só vão depois que alguém confirmar lá."
      />
    );
  }
  const sending = state.step === 'sending' ? state : null;
  const share = sending && sending.size > 0 ? sending.sent / sending.size : 0;
  return (
    <Middle icon="monitor" tone="accent" title="Mandando os seus dados">
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      >
        <View style={[styles.fill, { width: `${share * 100}%` }]} />
      </View>
      <AppText variant="label" color={colors.textMuted} style={styles.centered}>
        {sending ? progressText(sending.sent, sending.size) : 'Ligando ao computador'}
      </AppText>
      <AppText variant="body" color={colors.textSecondary} style={styles.centered}>
        Deixe o app aberto até terminar.
      </AppText>
    </Middle>
  );
}

type Tone = 'accent' | 'up' | 'danger' | 'muted';

function Middle({
  icon,
  tone,
  title,
  text,
  children,
}: {
  icon: IconName;
  tone: Tone;
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const ink = {
    accent: colors.accent,
    up: colors.up,
    danger: colors.danger,
    muted: colors.textMuted,
  };
  const tile = {
    accent: colors.accentTile,
    up: colors.upSurface,
    danger: colors.dangerSurface,
    muted: colors.surface1,
  };
  return (
    <View style={styles.middle}>
      <View style={[styles.circle, { backgroundColor: tile[tone] }]}>
        <Icon name={icon} size={30} color={ink[tone]} />
      </View>
      <AppText variant="title" style={[styles.centered, styles.stateTitle]}>
        {title}
      </AppText>
      {text ? (
        <AppText variant="body" color={colors.textSecondary} style={styles.centered}>
          {text}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

/** 280 Tela 2: the camera fills the screen under the title, with the frame to aim. */
function QrCamera({ onRead }: { onRead: (data: string) => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [permission, requestPermission] = useCameraPermissions();
  const read = useRef(false);

  // Never asked yet: Android asks at once (280: "Na primeira vez, o Android pergunta"). Once
  // refused, it asks again only on "Permitir".
  useEffect(() => {
    if (permission?.status === 'undetermined') void requestPermission();
  }, [permission?.status, requestPermission]);

  if (!permission || permission.status === 'undetermined') return <View style={styles.camera} />;
  if (!permission.granted) {
    return (
      <View style={styles.middle}>
        <AppText variant="body" color={colors.textSecondary} style={styles.centered}>
          Para ler o QR, o app precisa da câmera.
        </AppText>
        <View style={styles.allow}>
          <Button
            label="Permitir"
            variant="primary"
            onPress={() =>
              permission.canAskAgain ? void requestPermission() : void Linking.openSettings()
            }
          />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.camera}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (read.current) return;
          read.current = true;
          onRead(data);
        }}
      />
      <View style={styles.aim} pointerEvents="none">
        <View style={[styles.corner, styles.topLeft]} />
        <View style={[styles.corner, styles.topRight]} />
        <View style={[styles.corner, styles.bottomLeft]} />
        <View style={[styles.corner, styles.bottomRight]} />
      </View>
      <View style={styles.hint} pointerEvents="none">
        <AppText variant="body" color={colors.text} style={styles.centered}>
          Aponte para o QR code de
        </AppText>
        <AppText variant="heading" color={colors.text} style={styles.centered}>
          fit-track.pleaobraga.com
        </AppText>
      </View>
    </View>
  );
}

const AIM = 220;
const CORNER = 38;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    back: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: 48,
      alignSelf: 'flex-start',
      marginTop: spacing.sm,
    },
    title: { marginBottom: spacing.md },
    middle: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
    circle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    stateTitle: { fontSize: 30, lineHeight: 34 },
    centered: { textAlign: 'center' },
    track: {
      alignSelf: 'stretch',
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.surface2,
      overflow: 'hidden',
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
    },
    fill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
    foot: { gap: spacing.md, paddingTop: spacing.md },
    allow: { alignSelf: 'stretch', marginTop: spacing.sm },
    camera: {
      flex: 1,
      marginHorizontal: -spacing.xl,
      marginBottom: -spacing.xl,
      backgroundColor: colors.background,
      overflow: 'hidden',
    },
    aim: {
      position: 'absolute',
      left: '50%',
      top: '40%',
      width: AIM,
      height: AIM,
      marginLeft: -AIM / 2,
      marginTop: -AIM / 2,
    },
    corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.accent },
    topLeft: {
      left: 0,
      top: 0,
      borderLeftWidth: 4,
      borderTopWidth: 4,
      borderTopLeftRadius: radius.md,
    },
    topRight: {
      right: 0,
      top: 0,
      borderRightWidth: 4,
      borderTopWidth: 4,
      borderTopRightRadius: radius.md,
    },
    bottomLeft: {
      left: 0,
      bottom: 0,
      borderLeftWidth: 4,
      borderBottomWidth: 4,
      borderBottomLeftRadius: radius.md,
    },
    bottomRight: {
      right: 0,
      bottom: 0,
      borderRightWidth: 4,
      borderBottomWidth: 4,
      borderBottomRightRadius: radius.md,
    },
    hint: { position: 'absolute', left: spacing.xl, right: spacing.xl, top: '68%', gap: 2 },
  });
