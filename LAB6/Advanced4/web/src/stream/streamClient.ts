import { z } from 'zod';
import type { StreamEvent } from '../../../server/stream.ts';

// Zod otherwise probes for eval support, which the content security policy blocks and reports.
z.config({ jitless: true });

const eventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('token'), index: z.number().int().min(0), text: z.string() }),
  z.object({ type: z.literal('done'), tokens: z.number().int().min(0) }),
  z.object({ type: z.literal('error'), message: z.string() }),
]) satisfies z.ZodType<StreamEvent>;

function parseEvent(line: string): StreamEvent {
  try {
    return eventSchema.parse(JSON.parse(line));
  } catch {
    throw new Error('The server sent an invalid stream event');
  }
}

/**
 * Yields the text of each token and returns after the "done" event. Throws for an HTTP error, an
 * "error" event, a missing token, or a connection that ends before the stream is complete.
 */
export async function* readTokens(url: string, accessToken: string, signal: AbortSignal): AsyncGenerator<string, void> {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal });
  if (!response.ok || !response.body) throw new Error(`The stream could not start (HTTP ${response.status})`);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) throw new Error('The connection closed before the stream was complete');
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      // The last item is an unfinished line, or empty.
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const event = parseEvent(line);
        if (event.type === 'error') throw new Error(event.message);
        const expected = event.type === 'token' ? event.index : event.tokens;
        if (expected !== received) throw new Error('The stream lost part of the text');
        if (event.type === 'done') return;
        received += 1;
        yield event.text;
      }
    }
  } finally {
    // Also runs when the caller stops early, and closes the connection.
    await reader.cancel().catch(() => {});
  }
}
