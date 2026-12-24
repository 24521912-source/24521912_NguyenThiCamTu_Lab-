import { createHmac } from 'node:crypto';

import type { BrowserContext, WebSocketRoute } from '@playwright/test';

import type { FeedEvent } from '../../src/realtime/eventSchema.ts';
import { PUSHER, URL } from './environment.ts';

/**
 * MOCK of the Pusher service. The browser runs the real pusher-js client; this end speaks the
 * Pusher protocol and passes on the events of the server's Change Stream. It proves nothing
 * about delivery by the real provider.
 */
export async function installMockPusher(context: BrowserContext) {
  const subscribers = new Set<WebSocketRoute>();
  let position = 0;
  let connections = 0;
  let last: FeedEvent | undefined;

  const deliver = (event: FeedEvent) => {
    const message = { event: 'feed.changed', channel: 'private-feed', data: JSON.stringify(event) };
    for (const socket of subscribers) socket.send(JSON.stringify(message));
  };
  const poll = async () => {
    const response = await fetch(`${URL}/__test__/events?from=${position}`);
    for (const event of (await response.json()) as FeedEvent[]) {
      position += 1;
      last = event;
      deliver(event);
    }
  };
  await poll();
  const timer = setInterval(() => void poll().catch(() => {}), 100);

  await context.routeWebSocket(/\/app\/e2e-key/, (socket) => {
    const socketId = `1.${(connections += 1)}`;
    const send = (event: string, data: unknown, channel?: string) =>
      socket.send(JSON.stringify({ event, channel, data: JSON.stringify(data) }));

    socket.onMessage((message) => {
      const { event, data } = JSON.parse(String(message)) as { event: string; data: { channel: string; auth: string } };
      if (event === 'pusher:ping') send('pusher:pong', {});
      if (event !== 'pusher:subscribe') return;
      const signature = createHmac('sha256', PUSHER.secret).update(`${socketId}:${data.channel}`).digest('hex');
      if (data.auth !== `${PUSHER.key}:${signature}`) throw new Error('Unauthorized subscription reached the mock');
      subscribers.add(socket);
      send('pusher_internal:subscription_succeeded', {}, data.channel);
    });
    socket.onClose(() => subscribers.delete(socket));
    send('pusher:connection_established', { socket_id: socketId, activity_timeout: 120 });
  });

  return {
    /** Sends the latest event again, as at-least-once delivery may do. */
    repeatLast() {
      if (!last) throw new Error('No event has been delivered yet');
      deliver(last);
    },
    /** Drops every connection. Code 4200 tells the client to reconnect at once. */
    async disconnect() {
      const sockets = [...subscribers];
      subscribers.clear();
      await Promise.all(sockets.map((socket) => socket.close({ code: 4200, reason: 'Reconnect' })));
    },
    stop: () => clearInterval(timer),
  };
}
