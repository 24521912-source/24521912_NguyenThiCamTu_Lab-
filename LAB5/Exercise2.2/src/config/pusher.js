import Pusher from 'pusher';

export function createPusher({ appId, key, secret, cluster }) {
    return new Pusher({
        appId,
        key,
        secret,
        cluster,
        useTLS: true
    });
}
