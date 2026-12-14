export type RealtimeConfig =
  | { mode: 'pusher'; key: string; cluster: string }
  | { mode: 'mock' }
  | { mode: 'invalid'; message: string };

interface RealtimeEnv {
  VITE_PUSHER_KEY?: string;
  VITE_PUSHER_CLUSTER?: string;
}

/**
 * Both public values set -> real Pusher. Both empty -> the clearly labelled local
 * mock transport. Only one set -> configuration error (never a silent fallback).
 */
export function readRealtimeConfig(env: RealtimeEnv): RealtimeConfig {
  const key = env.VITE_PUSHER_KEY?.trim();
  const cluster = env.VITE_PUSHER_CLUSTER?.trim();

  if (key && cluster) return { mode: 'pusher', key, cluster };
  if (!key && !cluster) return { mode: 'mock' };

  const missing = key ? 'VITE_PUSHER_CLUSTER' : 'VITE_PUSHER_KEY';
  return {
    mode: 'invalid',
    message: `Incomplete Pusher configuration: ${missing} is missing. Set both VITE_PUSHER_KEY and VITE_PUSHER_CLUSTER, or leave both empty to use the mock transport.`,
  };
}
