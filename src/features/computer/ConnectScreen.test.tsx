import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Linking } from 'react-native';

import { getSentToComputerAt, recordSentToComputer } from '@/db/repositories/computer';
import type { Db } from '@/db/types';
import type { Message } from '@/domain/computer/protocol';
import { renderWithProviders } from '@/testing/renderWithProviders';

import ConnectScreen from './ConnectScreen';
import type { SenderDeps } from './sender';
import type { MeetingPoint, PhoneChannel, PhonePeer } from './types';

const ROOM = '0123456789abcdef0123456789abcdef';
const QR = `fittrack://ligar?s=${ROOM}`;

const mockRouter = { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
let mockParams: { s?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('react-native-webrtc', () => ({}));
jest.mock('expo-device', () => ({ deviceName: 'Celular de teste', modelName: null }));
jest.mock('expo-file-system', () => ({}));

let mockPermission: { granted: boolean; canAskAgain: boolean; status: string } | null;
const mockRequest = jest.fn();
jest.mock('expo-camera', () => {
  const { Pressable: Press, Text: Txt } =
    jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useCameraPermissions: () => [mockPermission, mockRequest],
    CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: (r: { data: string }) => void }) => (
      <>
        <Press testID="scan-qr" onPress={() => onBarcodeScanned({ data: mockQr })}>
          <Txt>câmera</Txt>
        </Press>
      </>
    ),
  };
});
let mockQr = QR;

/** The other end: a computer that says what the test tells it. */
class Link {
  channel: PhoneChannel & { texts: Message[] } = {
    texts: [],
    bufferedAmount: 0,
    onMessage: null,
    onClose: null,
    send: (data) => {
      if (typeof data === 'string') this.channel.texts.push(JSON.parse(data));
    },
  };
  peer: PhonePeer = {
    onChannel: null,
    answer: async () => ({ type: 'answer', sdp: 'v=0 answer' }),
    close: () => {},
  };
  meeting: MeetingPoint = {
    offer: jest.fn(async () => ({ type: 'offer' as const, sdp: 'v=0 offer' })),
    answer: jest.fn(async () => true),
  };
  timers: (() => void)[] = [];
  deps = (db: Db): SenderDeps => ({
    meeting: this.meeting,
    createPeer: () => this.peer,
    readCopy: async () => ({
      identity: 'id-phone-0001',
      name: 'Celular',
      bytes: new Uint8Array(40),
    }),
    onSaved: (at) => recordSentToComputer(db, at),
    now: () => 1_000,
    sleep: async () => {},
    later: (_ms, run) => {
      this.timers.push(run);
      return () => {
        this.timers = this.timers.filter((t) => t !== run);
      };
    },
  });
  async open() {
    await act(async () => {
      this.peer.onChannel?.(this.channel);
      await new Promise((r) => setImmediate(r));
    });
  }
  async say(message: Message) {
    await act(async () => {
      this.channel.onMessage?.(JSON.stringify(message));
      await new Promise((r) => setImmediate(r));
    });
  }
  /** Runs the timers waiting now (only the first `count` of them, if given). */
  async fireTimers(count?: number) {
    await act(async () => {
      for (const run of this.timers.slice(0, count)) run();
      await new Promise((r) => setImmediate(r));
    });
  }
}

const flush = () => act(async () => new Promise((r) => setImmediate(r)));

beforeEach(() => {
  mockParams = {};
  mockQr = QR;
  mockPermission = { granted: true, canAskAgain: true, status: 'granted' };
  jest.clearAllMocks();
  mockRouter.canGoBack.mockReturnValue(true);
});

describe('ConnectScreen', () => {
  it('reads the QR and sends the data, then "Concluir" goes back (280 Telas 2 to 4)', async () => {
    const link = new Link();
    const { db } = await renderWithProviders(<ConnectScreen deps={link.deps} />);
    expect(screen.getByText('Ligar ao computador')).toBeOnTheScreen();
    expect(screen.getByText('Configurações')).toBeOnTheScreen();
    expect(screen.getByText('Aponte para o QR code de')).toBeOnTheScreen();
    expect(screen.getByText('fit-track.pleaobraga.com')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('scan-qr'));
    await flush();
    expect(link.meeting.offer).toHaveBeenCalledWith(ROOM);
    expect(screen.getByText('Mandando os seus dados')).toBeOnTheScreen();
    expect(screen.getByText('Ligando ao computador')).toBeOnTheScreen();

    await link.open();
    expect(link.channel.texts[0]).toMatchObject({ t: 'hello', identity: 'id-phone-0001' });
    await link.say({ t: 'go' });
    expect(screen.getByText('0,0 de 0,0 MB')).toBeOnTheScreen();
    expect(screen.getByText('Deixe o app aberto até terminar.')).toBeOnTheScreen();
    expect(getSentToComputerAt(db)).toBeNull();

    await link.say({ t: 'saved' });
    expect(screen.getByText('Dados no computador')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Os seus treinos já aparecem no computador. Para trazer o que mudar, leia o QR de novo.',
      ),
    ).toBeOnTheScreen();
    expect(getSentToComputerAt(db)).toBe(1_000);
    await fireEvent.press(screen.getByText('Concluir'));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("says a QR that is not the site's is not, and reads again", async () => {
    mockQr = 'https://example.com/qualquer';
    const link = new Link();
    await renderWithProviders(<ConnectScreen deps={link.deps} />);
    await fireEvent.press(screen.getByTestId('scan-qr'));
    expect(screen.getByText('Não deu para ligar')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Este QR não é do fit-track. Leia o QR que aparece em fit-track.pleaobraga.com.',
      ),
    ).toBeOnTheScreen();
    expect(link.meeting.offer).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Ler o QR de novo'));
    expect(screen.getByText('Aponte para o QR code de')).toBeOnTheScreen();
  });

  it('starts at once when opened by the QR link, and "Concluir" goes to Treinos', async () => {
    mockParams = { s: ROOM };
    const link = new Link();
    await renderWithProviders(<ConnectScreen deps={link.deps} />);
    await flush();
    expect(link.meeting.offer).toHaveBeenCalledWith(ROOM);
    expect(screen.queryByText('Aponte para o QR code de')).not.toBeOnTheScreen();
    expect(screen.getByText('Voltar')).toBeOnTheScreen();

    await link.open();
    await link.say({ t: 'stop', reason: 'cancelled' });
    expect(screen.getByText('Não foi mandado')).toBeOnTheScreen();
    expect(link.channel.texts.filter((m) => m.t !== 'hello')).toEqual([]);
    await fireEvent.press(screen.getByText('Concluir'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('refuses a link whose room is not one, before asking the site anything', async () => {
    mockParams = { s: 'x' };
    const link = new Link();
    await renderWithProviders(<ConnectScreen deps={link.deps} />);
    await flush();
    expect(screen.getByText('Não deu para ligar')).toBeOnTheScreen();
    expect(link.meeting.offer).not.toHaveBeenCalled();
  });

  it('asks to confirm on the computer when it keeps another phone (286 Tela 2)', async () => {
    const link = new Link();
    await renderWithProviders(<ConnectScreen deps={link.deps} />);
    await fireEvent.press(screen.getByTestId('scan-qr'));
    await flush();
    await link.open();
    await link.fireTimers(1);
    expect(screen.getByText('Confirme no computador')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Ele já guarda os dados de outro celular. Os seus só vão depois que alguém confirmar lá.',
      ),
    ).toBeOnTheScreen();
  });

  it('fails after the time without finding each other, and copies the log (280 Tela 5)', async () => {
    const link = new Link();
    await renderWithProviders(<ConnectScreen deps={link.deps} />);
    await fireEvent.press(screen.getByTestId('scan-qr'));
    await flush();
    await link.fireTimers();
    expect(screen.getByText('Não deu para ligar')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'O celular e o computador não conseguiram se achar. Confira se os dois estão com internet e tente de novo.',
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Copiar log'));
    const copied = jest.mocked(Clipboard.setStringAsync).mock.calls[0]![0];
    expect(copied).toContain('QR lido');
    expect(copied).toContain('não deu: no-channel');
    expect(await screen.findByText('Log copiado')).toBeOnTheScreen();
  });

  it('asks for the camera once, and opens the app settings when Android will not ask again', async () => {
    mockPermission = { granted: false, canAskAgain: true, status: 'undetermined' };
    const first = await renderWithProviders(<ConnectScreen deps={new Link().deps} />);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Para ler o QR, o app precisa da câmera.')).not.toBeOnTheScreen();
    await first.unmount();

    // Refused once: no new request by itself (it looped on the emulator), only on "Permitir".
    mockRequest.mockClear();
    mockPermission = { granted: false, canAskAgain: true, status: 'denied' };
    const refused = await renderWithProviders(<ConnectScreen deps={new Link().deps} />);
    expect(mockRequest).not.toHaveBeenCalled();
    expect(screen.getByText('Para ler o QR, o app precisa da câmera.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Permitir'));
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await refused.unmount();

    mockPermission = { granted: false, canAskAgain: false, status: 'denied' };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await renderWithProviders(<ConnectScreen deps={new Link().deps} />);
    await fireEvent.press(screen.getByText('Permitir'));
    expect(openSettings).toHaveBeenCalled();
  });
});
