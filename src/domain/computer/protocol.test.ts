import { linkFor, parseMessage, roomOfLink } from './protocol';

const ROOM = '0123456789abcdef0123456789abcdef';

describe('parseMessage', () => {
  it('reads each message', () => {
    const hello = { t: 'hello', v: 1, identity: 'id-1234-abcd', name: 'Galaxy S23', size: 4096 };
    expect(parseMessage(JSON.stringify(hello))).toEqual(hello);
    expect(parseMessage('{"t":"go"}')).toEqual({ t: 'go' });
    expect(parseMessage('{"t":"end"}')).toEqual({ t: 'end' });
    expect(parseMessage('{"t":"saved"}')).toEqual({ t: 'saved' });
    expect(parseMessage('{"t":"stop","reason":"cancelled"}')).toEqual({
      t: 'stop',
      reason: 'cancelled',
    });
    expect(parseMessage('{"t":"failed","reason":"broken"}')).toEqual({
      t: 'failed',
      reason: 'broken',
    });
    expect(parseMessage('{"t":"error","reason":"x"}')).toEqual({ t: 'error', reason: 'x' });
  });

  it('keeps only the known fields', () => {
    expect(parseMessage('{"t":"go","extra":1}')).toEqual({ t: 'go' });
  });

  it('refuses what is not a message', () => {
    for (const text of [
      'nope',
      'null',
      '[]',
      '{"t":"other"}',
      '{"t":"stop","reason":"because"}',
      '{"t":"hello","v":1,"identity":"x","name":"a","size":1}',
      '{"t":"hello","v":1,"identity":"id-1234-abcd","name":"a","size":0}',
      '{"t":"hello","v":1,"identity":"id-1234-abcd","name":"a","size":1.5}',
      `{"t":"hello","v":1,"identity":"id-1234-abcd","name":"${'a'.repeat(101)}","size":1}`,
      '{"t":"hello","v":1,"identity":"<script>","name":"a","size":1}',
    ]) {
      expect(parseMessage(text)).toBeNull();
    }
  });
});

describe('the QR link', () => {
  it('carries only the room id', () => {
    expect(linkFor(ROOM)).toBe(`fittrack://ligar?s=${ROOM}`);
    expect(roomOfLink(linkFor(ROOM))).toBe(ROOM);
  });

  it("refuses links that are not the app's", () => {
    for (const link of [
      `https://fit-track.pleaobraga.com/?s=${ROOM}`,
      `fittrack://ligar?s=${ROOM}&m=https://evil.example`,
      'fittrack://ligar?s=short',
      `fittrack://outra?s=${ROOM}`,
    ]) {
      expect(roomOfLink(link)).toBeNull();
    }
  });
});
