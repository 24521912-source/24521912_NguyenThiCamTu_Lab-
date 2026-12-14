import Pusher from 'pusher-js';

import type { RealtimeConfig } from '../config/realtime';

export const POSTS_CHANNEL = 'posts';
export const POST_INSERTED_EVENT = 'inserted';

/** The subset of the pusher-js API the feed uses; a Pusher instance satisfies it. */
export interface RealtimeChannel {
  bind(event: string, callback: (data: unknown) => void): unknown;
  unbind_all(): unknown;
}

export interface RealtimeClient {
  subscribe(channelName: string): RealtimeChannel;
  unsubscribe(channelName: string): void;
  disconnect(): void;
}

/** Creates a new, caller-owned connection. */
export type ConnectRealtime = () => RealtimeClient;

export function createPusherConnector(key: string, cluster: string): ConnectRealtime {
  return () => new Pusher(key, { cluster });
}

interface MockListener {
  channel: string;
  event: string;
  callback: (data: unknown) => void;
}

/**
 * MOCK REALTIME TRANSPORT: an in-memory stand-in for Pusher used for local demos
 * and deterministic tests. It is not a live connection to any service.
 */
export function createMockRealtimeHub() {
  const listeners = new Set<MockListener>();
  let activeConnections = 0;

  const connect: ConnectRealtime = () => {
    const owned = new Map<string, Set<MockListener>>();
    let connected = true;
    activeConnections += 1;

    const release = (set: Set<MockListener>) => {
      for (const listener of set) listeners.delete(listener);
      set.clear();
    };

    return {
      subscribe(channelName) {
        const set = owned.get(channelName) ?? new Set<MockListener>();
        owned.set(channelName, set);
        return {
          bind(event, callback) {
            if (!connected) return;
            const listener = { channel: channelName, event, callback };
            set.add(listener);
            listeners.add(listener);
          },
          unbind_all() {
            release(set);
          },
        };
      },
      unsubscribe(channelName) {
        const set = owned.get(channelName);
        if (set) release(set);
        owned.delete(channelName);
      },
      disconnect() {
        if (!connected) return;
        connected = false;
        activeConnections -= 1;
        for (const set of owned.values()) release(set);
        owned.clear();
      },
    };
  };

  return {
    connect,
    emit(channel: string, event: string, data: unknown) {
      for (const listener of [...listeners]) {
        if (listener.channel === channel && listener.event === event) listener.callback(data);
      }
    },
    activeListenerCount: () => listeners.size,
    activeConnectionCount: () => activeConnections,
  };
}

export type MockRealtimeHub = ReturnType<typeof createMockRealtimeHub>;

export type RealtimeSetup =
  | { mode: 'pusher'; connect: ConnectRealtime }
  | { mode: 'mock'; connect: ConnectRealtime; hub: MockRealtimeHub }
  | { mode: 'invalid'; message: string };

export function createRealtimeSetup(config: RealtimeConfig): RealtimeSetup {
  switch (config.mode) {
    case 'pusher':
      return { mode: 'pusher', connect: createPusherConnector(config.key, config.cluster) };
    case 'mock': {
      const hub = createMockRealtimeHub();
      return { mode: 'mock', connect: hub.connect, hub };
    }
    case 'invalid':
      return config;
  }
}
