import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  MESSAGE_EVENT,
  getRoomChannel,
  createChannelAuthorizer,
  subscribeToRoom,
} from './pusher.js';

const ROOM_A = 'community-appeal-hub';
const ROOM_B = 'hen-ho-nhung-khong-yeu';

describe('Pusher client integration', () => {
  it('generates isolated private channels', () => {
    expect(getRoomChannel(ROOM_A)).toBe(
      'private-room-community-appeal-hub',
    );

    expect(getRoomChannel(ROOM_B)).toBe(
      'private-room-hen-ho-nhung-khong-yeu',
    );
  });

  it('rejects unknown rooms', () => {
    expect(() => getRoomChannel('unknown'))
      .toThrow('Invalid room ID.');
  });

  it('authorizes channels with a Firebase token', async () => {
    const user = {
      getIdToken: vi.fn().mockResolvedValue('test-token'),
    };

    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        auth: 'test-signature',
      }),
    });

    const authorizer = createChannelAuthorizer(
      user,
      fetcher,
      '/api',
    );

    const params = {
      socketId: '123.456',
      channelName: getRoomChannel(ROOM_A),
    };

    const result = await new Promise((resolve) => {
      authorizer(params, (error, data) => {
        resolve({ error, data });
      });
    });

    expect(fetcher).toHaveBeenCalledWith(
      '/api/pusher/auth',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          socket_id: '123.456',
          channel_name: getRoomChannel(ROOM_A),
        }),
      },
    );

    expect(result.error).toBeNull();
    expect(result.data.auth).toBe('test-signature');
  });

  it('reports unauthorized channel requests', async () => {
    const user = {
      getIdToken: async () => 'test-token',
    };

    const fetcher = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
    });

    const authorizer = createChannelAuthorizer(
      user,
      fetcher,
      '/api',
    );

    const result = await new Promise((resolve) => {
      authorizer(
        {
          socketId: '123.456',
          channelName: getRoomChannel(ROOM_A),
        },
        (error, data) => resolve({ error, data }),
      );
    });

    expect(result.error.message).toContain('403');
    expect(result.data).toBeNull();
  });

  it('reports Firebase token failures', async () => {
    const user = {
      getIdToken: async () => {
        throw new Error('Token unavailable');
      },
    };

    const fetcher = vi.fn();

    const authorizer = createChannelAuthorizer(
      user,
      fetcher,
      '/api',
    );

    const result = await new Promise((resolve) => {
      authorizer(
        {
          socketId: '123.456',
          channelName: getRoomChannel(ROOM_A),
        },
        (error, data) => resolve({ error, data }),
      );
    });

    expect(result.error.message)
      .toBe('Token unavailable');

    expect(fetcher).not.toHaveBeenCalled();
  });

  it('binds and cleans up room subscriptions', () => {
    const channel = {
      bind: vi.fn(),
      unbind: vi.fn(),
    };

    const client = {
      subscribe: vi.fn().mockReturnValue(channel),
      unsubscribe: vi.fn(),
    };

    const handlers = {
      onMessage: vi.fn(),
      onSubscribed: vi.fn(),
      onError: vi.fn(),
    };

    const cleanup = subscribeToRoom(
      client,
      ROOM_A,
      handlers,
    );

    expect(client.subscribe).toHaveBeenCalledWith(
      getRoomChannel(ROOM_A),
    );

    expect(channel.bind).toHaveBeenCalledTimes(3);

    expect(channel.bind).toHaveBeenCalledWith(
      MESSAGE_EVENT,
      handlers.onMessage,
    );

    cleanup();

    expect(channel.unbind).toHaveBeenCalledTimes(3);

    expect(channel.unbind).toHaveBeenCalledWith(
      MESSAGE_EVENT,
      handlers.onMessage,
    );

    expect(client.unsubscribe).toHaveBeenCalledWith(
      getRoomChannel(ROOM_A),
    );
  });
});