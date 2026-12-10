import Pusher from 'pusher';

let client;

export function getPusher() {
  if (client) {
    return client;
  }

  const config = {
    appId: process.env.PUSHER_APP_ID,
    key: process.env.PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.PUSHER_CLUSTER,
  };

  for (const value of Object.values(config)) {
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      value.startsWith('YOUR_')
    ) {
      throw new Error('Pusher configuration is incomplete.');
    }
  }

  client = new Pusher({
    ...config,
    useTLS: true,
    timeout: 5000,
  });

  return client;
}