import { describe, expect, it } from 'vitest';

import { readRealtimeConfig } from '../src/config/realtime';
import { createRealtimeSetup } from '../src/services/realtime';

describe('readRealtimeConfig', () => {
  it('uses Pusher when key and cluster are both set', () => {
    expect(readRealtimeConfig({ VITE_PUSHER_KEY: ' key ', VITE_PUSHER_CLUSTER: 'ap1' })).toEqual({
      mode: 'pusher',
      key: 'key',
      cluster: 'ap1',
    });
  });

  it('uses the mock transport when both are empty', () => {
    expect(readRealtimeConfig({})).toEqual({ mode: 'mock' });
    expect(readRealtimeConfig({ VITE_PUSHER_KEY: ' ', VITE_PUSHER_CLUSTER: '' })).toEqual({ mode: 'mock' });
  });

  it('reports partial configuration instead of falling back silently', () => {
    const config = readRealtimeConfig({ VITE_PUSHER_KEY: 'key' });
    expect(config.mode).toBe('invalid');
    expect(config.mode === 'invalid' && config.message).toContain('VITE_PUSHER_CLUSTER is missing');
  });
});

describe('createRealtimeSetup', () => {
  it('builds a mock hub only in mock mode', () => {
    const setup = createRealtimeSetup({ mode: 'mock' });
    expect(setup.mode === 'mock' && typeof setup.hub.emit).toBe('function');
    expect(createRealtimeSetup({ mode: 'pusher', key: 'k', cluster: 'c' }).mode).toBe('pusher');
  });
});
