import { OFFER_WAIT_MS, meetingPoint } from './meetingPoint';

const ROOM = '0123456789abcdef0123456789abcdef';
const OFFER = { type: 'offer', sdp: 'v=0 offer' };

const answer = (status: number, body?: string) =>
  ({ status, text: async () => body ?? '' }) as Response;

describe('meetingPoint', () => {
  it('reads the offer from the site, by the room id only', async () => {
    const fetcher = jest.fn(async () => answer(200, JSON.stringify(OFFER)));
    await expect(meetingPoint(fetcher).offer(ROOM)).resolves.toEqual(OFFER);
    expect(fetcher).toHaveBeenCalledWith(`https://fit-track.pleaobraga.com/api/room/${ROOM}/offer`);
  });

  it('waits a little for an offer not written yet, then gives up', async () => {
    const later = jest.fn(async () => answer(204));
    const sleep = jest.fn(async () => {});
    await expect(meetingPoint(later, sleep).offer(ROOM)).resolves.toBeNull();
    expect(later.mock.calls.length).toBe(OFFER_WAIT_MS / 500 + 1);

    const fetcher = jest
      .fn()
      .mockResolvedValueOnce(answer(204))
      .mockResolvedValueOnce(answer(200, JSON.stringify(OFFER)));
    await expect(meetingPoint(fetcher, sleep).offer(ROOM)).resolves.toEqual(OFFER);
  });

  it('says a room is gone, and refuses what is not an offer', async () => {
    await expect(meetingPoint(async () => answer(404)).offer(ROOM)).resolves.toBeNull();
    const bad = async () => answer(200, JSON.stringify({ type: 'answer', sdp: 'v=0' }));
    await expect(meetingPoint(bad).offer(ROOM)).rejects.toThrow('oferta inválida');
    await expect(meetingPoint(async () => answer(429)).offer(ROOM)).rejects.toThrow('429');
  });

  it('writes the answer as {type, sdp} only', async () => {
    const fetcher = jest.fn(async (_url: string, _init?: RequestInit) => answer(204));
    const written = await meetingPoint(fetcher).answer(ROOM, {
      type: 'answer',
      sdp: 'v=0 answer',
      ...({ extra: 1 } as object),
    });
    expect(written).toBe(true);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(`https://fit-track.pleaobraga.com/api/room/${ROOM}/answer`);
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(String(init?.body))).toEqual({ type: 'answer', sdp: 'v=0 answer' });
  });

  it('says the room is gone or already answered', async () => {
    const description = { type: 'answer' as const, sdp: 'v=0' };
    await expect(meetingPoint(async () => answer(404)).answer(ROOM, description)).resolves.toBe(
      false,
    );
    await expect(meetingPoint(async () => answer(409)).answer(ROOM, description)).resolves.toBe(
      false,
    );
  });
});
