import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from './errors.ts';

/** One JSON object per line. Every complete stream ends with exactly one "done" or "error" event. */
export type StreamEvent =
  | { type: 'token'; index: number; text: string }
  | { type: 'done'; tokens: number }
  | { type: 'error'; message: string };

const paramsSchema = z
  .strictObject({
    tokens: z.coerce.number().int().min(1).max(5000).default(400),
    /** Tokens per second. */
    rate: z.coerce.number().int().min(20).max(2000).default(200),
    seed: z.coerce.number().int().min(0).max(9999).default(1),
    /** Sends an error event after this many tokens. */
    failAt: z.coerce.number().int().min(0).optional(),
  })
  .refine(({ tokens, failAt }) => failAt === undefined || failAt < tokens, { path: ['failAt'] });

export type StreamParams = z.output<typeof paramsSchema>;

// "<b>markup</b>" shows that the UI treats the text as text, and "café" needs more than one byte per character.
const WORDS = 'the server checks bytes before it stores a file and every token keeps its place while <b>markup</b> stays plain text at the café'.split(' ');
const TOKENS_PER_PARAGRAPH = 60;
const TICK_MS = 10;

/** The same parameters always give the same events. */
export function* syntheticEvents({ tokens, seed, failAt }: StreamParams): Generator<StreamEvent, void> {
  let state = seed;
  for (let index = 0; index < tokens; index += 1) {
    if (index === failAt) {
      yield { type: 'error', message: 'The synthetic source failed on request' };
      return;
    }
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    const word = WORDS[Math.floor((state / 2 ** 32) * WORDS.length)] ?? '';
    const separator = index === 0 ? '' : index % TOKENS_PER_PARAGRAPH === 0 ? '\n\n' : ' ';
    yield { type: 'token', index, text: separator + word };
  }
  yield { type: 'done', tokens };
}

export const streamHandler: RequestHandler = async (req, res) => {
  const params = paramsSchema.safeParse(req.query);
  if (!params.success) throw new HttpError(400, 'Invalid stream parameters');

  const abort = new AbortController();
  const { signal } = abort;
  res.once('close', () => abort.abort());
  res.set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();

  const events = syntheticEvents(params.data);
  const startedAt = performance.now();
  let sent = 0;
  try {
    for (;;) {
      await sleep(TICK_MS, undefined, { signal });
      // Timers can be late (about 15 ms on Windows), so the elapsed time decides how many tokens are due.
      const due = Math.floor(((performance.now() - startedAt) / 1000) * params.data.rate);
      let lines = '';
      for (; sent < due; sent += 1) {
        const { value, done } = events.next();
        if (done) {
          res.end(lines);
          return;
        }
        lines += `${JSON.stringify(value)}\n`;
      }
      if (lines && !res.write(lines)) await once(res, 'drain', { signal });
    }
  } catch (error) {
    // The client left, so nobody is waiting for the rest.
    if (!signal.aborted) throw error;
  }
};
