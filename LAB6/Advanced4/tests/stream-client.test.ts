import { afterEach, describe, expect, it, vi } from 'vitest';
import { syntheticEvents } from '../server/stream.ts';
import { readTokens } from '../web/src/stream/streamClient.ts';
import { serve, TOKENS } from './helpers.ts';

afterEach(() => vi.unstubAllGlobals());

const encode = (text: string) => new TextEncoder().encode(text);
const token = (index: number, text: string) => `${JSON.stringify({ type: 'token', index, text })}\n`;
const done = (tokens: number) => `${JSON.stringify({ type: 'done', tokens })}\n`;

/** Makes fetch return a body that arrives in exactly these network chunks. */
function mockBody(chunks: Uint8Array[]) {
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks.shift();
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
    cancel,
  });
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body)));
  return cancel;
}

async function collect(url = '/stream', accessToken = 'token', signal = new AbortController().signal) {
  const parts: string[] = [];
  let error: unknown;
  try {
    for await (const text of readTokens(url, accessToken, signal)) parts.push(text);
  } catch (caught) {
    error = caught;
  }
  return { parts, error };
}

describe('readTokens', () => {
  it('joins events and characters that are split across network chunks', async () => {
    const bytes = encode(token(0, 'café') + token(1, ' ☕') + done(2));
    mockBody(Array.from(bytes, (byte) => Uint8Array.of(byte)));
    expect(await collect()).toEqual({ parts: ['café', ' ☕'], error: undefined });
  });

  it('reads several events from one chunk and ignores anything after "done"', async () => {
    mockBody([encode(token(0, 'a') + token(1, 'b') + done(2) + token(2, 'late'))]);
    expect(await collect()).toEqual({ parts: ['a', 'b'], error: undefined });
  });

  it.each([
    ['an error event', '{"type":"error","message":"Source failed"}\n', 'Source failed'],
    ['invalid JSON', 'not json\n', 'The server sent an invalid stream event'],
    ['an unknown event', '{"type":"html","text":"<b>"}\n', 'The server sent an invalid stream event'],
    ['a missing token', token(2, 'c'), 'The stream lost part of the text'],
    ['an incomplete total', done(9), 'The stream lost part of the text'],
    ['an early end', '', 'The connection closed before the stream was complete'],
    ['an unfinished line', '{"type":"done"', 'The connection closed before the stream was complete'],
  ])('keeps the received text and reports %s', async (_name, rest, message) => {
    mockBody([encode(token(0, 'a') + rest)]);
    const { parts, error } = await collect();
    expect(parts).toEqual(['a']);
    expect(error).toEqual(new Error(message));
  });

  it('closes the connection when the caller stops early', async () => {
    const cancel = mockBody([encode(token(0, 'a')), encode(token(1, 'b')), encode(token(2, 'c'))]);
    for await (const text of readTokens('/stream', 'token', new AbortController().signal)) {
      expect(text).toBe('a');
      break;
    }
    expect(cancel).toHaveBeenCalledOnce();
  });
});

describe('readTokens with the real server', () => {
  it('receives the complete text', async () => {
    const url = `${await serve()}/api/stream?tokens=300&rate=2000&seed=5`;
    const expected = [...syntheticEvents({ tokens: 300, rate: 2000, seed: 5 })].flatMap((event) => (event.type === 'token' ? [event.text] : []));
    expect(await collect(url, TOKENS.carol)).toEqual({ parts: expected, error: undefined });
  });

  it('reports a refused request', async () => {
    const { error } = await collect(`${await serve()}/api/stream`, 'wrong');
    expect(error).toEqual(new Error('The stream could not start (HTTP 401)'));
  });

  it('stops with an AbortError', async () => {
    const abort = new AbortController();
    setTimeout(() => abort.abort(), 100);
    const { parts, error } = await collect(`${await serve()}/api/stream?tokens=5000&rate=500`, TOKENS.carol, abort.signal);
    expect(error).toMatchObject({ name: 'AbortError' });
    expect(parts.length).toBeLessThan(5000);
  });
});
