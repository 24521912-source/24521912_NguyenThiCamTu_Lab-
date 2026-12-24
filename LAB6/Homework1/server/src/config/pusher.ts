import Pusher from 'pusher';

export interface PusherCredentials {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusher(credentials: PusherCredentials): Pusher {
  return new Pusher({ ...credentials, useTLS: true, timeout: 5_000 });
}
