import { createHmac } from 'node:crypto';

import type { BrowserContext, WebSocketRoute } from '@playwright/test';

import type { Post } from '../../src/shared/post.schema.ts';
import { userChannel } from '../../src/shared/realtime.schema.ts';
import { PUSHER } from './environment.ts';

/**
 * Deterministic local replacement for the Pusher service. The browser runs the real
 * pusher-js client; this end speaks the Pusher protocol and sends events only when a test
 * asks for them. It proves nothing about delivery by the real provider.
 */
export async function installPusherFixture(context: BrowserContext) {
  const subscribers = new Map<WebSocketRoute, string>();
  let connections = 0;

  await context.routeWebSocket(/\/app\/e2e-key/, (socket) => {
    const socketId = `1.${(connections += 1)}`;
    const send = (event: string, data: unknown, channel?: string) =>
      socket.send(JSON.stringify({ event, channel, data: JSON.stringify(data) }));

    socket.onMessage((message) => {
      const { event, data } = JSON.parse(String(message)) as {
        event: string;
        data: { channel: string; auth: string };
      };
      if (event === 'pusher:ping') send('pusher:pong', {});
      if (event !== 'pusher:subscribe') return;

      const signature = createHmac('sha256', PUSHER.secret).update(`${socketId}:${data.channel}`).digest('hex');
      if (data.auth !== `${PUSHER.key}:${signature}`) throw new Error('Unauthorized subscription reached the fixture');
      subscribers.set(socket, data.channel);
      send('pusher_internal:subscription_succeeded', {}, data.channel);
    });
    socket.onClose(() => subscribers.delete(socket));
    send('pusher:connection_established', { socket_id: socketId, activity_timeout: 120 });
  });

  return {
    emit(event: string, post: Post) {
      const channel = userChannel(post.ownerUid);
      const targets = [...subscribers].filter(([, name]) => name === channel);
      if (targets.length === 0) throw new Error(`Nobody is subscribed to ${channel}`);
      for (const [socket] of targets) {
        socket.send(JSON.stringify({ event, channel, data: JSON.stringify(post) }));
      }
    },
    /** Drops every connection, as a provider or network interruption would. */
    async disconnect() {
      const sockets = [...subscribers.keys()];
      subscribers.clear();
      await Promise.all(sockets.map((socket) => socket.close({ code: 4200, reason: 'Reconnect' })));
    },
  };
}
